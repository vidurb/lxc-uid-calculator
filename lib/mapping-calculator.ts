export interface Mapping {
  type: 'uid' | 'gid';
  containerStart: number;
  containerEnd: number;
  hostStart: number;
  hostEnd: number;
}

export interface IdMapRange {
  containerStart: number;
  hostStart: number;
  count: number;
}

export interface ParsedRange {
  start: number;
  end: number;
}

const MAX_ID = 65535;
const DEFAULT_HOST_START = 100000;

/**
 * Parses a range input string into start and end values.
 * Supports formats: "1000-2000", "1000:2000", or single number "1000"
 */
export function parseRange(input: string): ParsedRange {
  const trimmed = input.trim();
  
  // Try hyphen separator
  if (trimmed.includes('-')) {
    const parts = trimmed.split('-').map(s => s.trim());
    if (parts.length !== 2) {
      throw new Error('Invalid range format. Use "start-end" or "start:end"');
    }
    const start = parseInt(parts[0], 10);
    const end = parseInt(parts[1], 10);
    
    if (isNaN(start) || isNaN(end)) {
      throw new Error('Range values must be valid numbers');
    }
    
    if (start > end) {
      throw new Error('Range start must be less than or equal to end');
    }
    
    return { start, end };
  }
  
  // Try colon separator
  if (trimmed.includes(':')) {
    const parts = trimmed.split(':').map(s => s.trim());
    if (parts.length !== 2) {
      throw new Error('Invalid range format. Use "start-end" or "start:end"');
    }
    const start = parseInt(parts[0], 10);
    const end = parseInt(parts[1], 10);
    
    if (isNaN(start) || isNaN(end)) {
      throw new Error('Range values must be valid numbers');
    }
    
    if (start > end) {
      throw new Error('Range start must be less than or equal to end');
    }
    
    return { start, end };
  }
  
  // Single number
  const single = parseInt(trimmed, 10);
  if (isNaN(single)) {
    throw new Error('Input must be a valid number or range');
  }
  
  return { start: single, end: single };
}

/**
 * Validates a mapping range
 */
function validateMapping(mapping: Mapping): void {
  if (
    mapping.containerStart < 0 ||
    mapping.containerEnd > MAX_ID ||
    mapping.hostStart < 0 ||
    mapping.hostEnd > MAX_ID
  ) {
    throw new Error(
      `Invalid mapping: IDs must be between 0 and ${MAX_ID}`
    );
  }
  
  if (mapping.containerStart > mapping.containerEnd) {
    throw new Error('Container start must be less than or equal to end');
  }
  
  if (mapping.hostStart > mapping.hostEnd) {
    throw new Error('Host start must be less than or equal to end');
  }
  
  const containerCount = mapping.containerEnd - mapping.containerStart + 1;
  const hostCount = mapping.hostEnd - mapping.hostStart + 1;
  
  if (containerCount !== hostCount) {
    throw new Error('Container and host ranges must have the same count');
  }
}

/**
 * Checks for overlapping ranges within a list of mappings
 */
function checkOverlaps(mappings: Mapping[]): void {
  // Sort by container start
  const sorted = [...mappings].sort(
    (a, b) => a.containerStart - b.containerStart
  );
  
  for (let i = 0; i < sorted.length - 1; i++) {
    const current = sorted[i];
    const next = sorted[i + 1];
    
    // Check if current range overlaps with next
    if (current.containerEnd >= next.containerStart) {
      throw new Error(
        `Overlapping container ranges: ${current.containerStart}-${current.containerEnd} overlaps with ${next.containerStart}-${next.containerEnd}`
      );
    }
  }
}

/**
 * Checks if a host ID range conflicts with any existing host ID ranges
 */
function conflictsWithRanges(
  hostStart: number,
  hostEnd: number,
  customMappings: Mapping[],
  existingRanges: IdMapRange[]
): boolean {
  // Check conflicts with custom mappings
  for (const mapping of customMappings) {
    // Check if the ranges overlap
    if (
      (hostStart >= mapping.hostStart && hostStart <= mapping.hostEnd) ||
      (hostEnd >= mapping.hostStart && hostEnd <= mapping.hostEnd) ||
      (mapping.hostStart >= hostStart && mapping.hostStart <= hostEnd) ||
      (mapping.hostEnd >= hostStart && mapping.hostEnd <= hostEnd)
    ) {
      return true;
    }
  }
  
  // Check conflicts with already-generated ranges
  for (const range of existingRanges) {
    const rangeHostEnd = range.hostStart + range.count - 1;
    // Check if the ranges overlap
    if (
      (hostStart >= range.hostStart && hostStart <= rangeHostEnd) ||
      (hostEnd >= range.hostStart && hostEnd <= rangeHostEnd) ||
      (range.hostStart >= hostStart && range.hostStart <= hostEnd) ||
      (rangeHostEnd >= hostStart && rangeHostEnd <= hostEnd)
    ) {
      return true;
    }
  }
  
  return false;
}

/**
 * Finds the next available host ID start that doesn't conflict with custom mappings or existing ranges
 * and maintains the default mapping pattern where possible
 */
function findNonConflictingHostStart(
  containerStart: number,
  count: number,
  customMappings: Mapping[],
  existingRanges: IdMapRange[]
): number {
  // Start with the default mapping
  let hostStart = DEFAULT_HOST_START + containerStart;
  let hostEnd = hostStart + count - 1;
  
  // If it doesn't conflict, use it
  if (!conflictsWithRanges(hostStart, hostEnd, customMappings, existingRanges)) {
    return hostStart;
  }
  
  // Collect all host ID ranges (from custom mappings and existing ranges), sorted by start
  const allRanges: Array<{ start: number; end: number }> = [];
  
  // Add custom mapping ranges
  for (const mapping of customMappings) {
    allRanges.push({ start: mapping.hostStart, end: mapping.hostEnd });
  }
  
  // Add existing range ranges
  for (const range of existingRanges) {
    allRanges.push({
      start: range.hostStart,
      end: range.hostStart + range.count - 1,
    });
  }
  
  // Sort by start
  allRanges.sort((a, b) => a.start - b.start);
  
  // Try to find a gap that fits our count
  let candidateStart = hostStart;
  let maxIterations = 1000; // Safety limit
  let iterations = 0;
  
  while (iterations < maxIterations) {
    iterations++;
    
    // Check if current candidate conflicts
    const conflicts = conflictsWithRanges(
      candidateStart,
      candidateStart + count - 1,
      customMappings,
      existingRanges
    );
    
    if (!conflicts) {
      // Found a non-conflicting range
      return candidateStart;
    }
    
    // Find the next conflict and start after it
    let nextConflictEnd = candidateStart - 1;
    for (const range of allRanges) {
      if (
        range.start <= candidateStart + count - 1 &&
        range.end > nextConflictEnd
      ) {
        nextConflictEnd = range.end;
      }
    }
    
    // Move candidate start to after the conflict
    candidateStart = nextConflictEnd + 1;
    
    // Safety check
    if (candidateStart + count - 1 > MAX_ID) {
      throw new Error(
        `Cannot find non-conflicting host ID range for container ${containerStart}-${containerStart + count - 1}. The range would exceed MAX_ID (${MAX_ID})`
      );
    }
  }
  
  throw new Error(
    `Cannot find non-conflicting host ID range for container ${containerStart}-${containerStart + count - 1} after ${maxIterations} iterations`
  );
}

/**
 * Calculates LXC ID mappings for UIDs or GIDs.
 * 
 * The algorithm works as follows:
 * 1. Default mapping: Container 0-65535 → Host 100000-165535
 * 2. For each user-specified mapping (container range → host range):
 *    - Split the range around the mapped range
 *    - Create segments: before, mapped, after
 * 3. Handle multiple mappings by sorting and merging ranges
 */
function calculateMappingsForType(mappings: Mapping[]): IdMapRange[] {
  if (mappings.length === 0) {
    // Return default mapping
    return [{
      containerStart: 0,
      hostStart: DEFAULT_HOST_START,
      count: MAX_ID + 1,
    }];
  }
  
  // Validate all mappings
  for (const mapping of mappings) {
    validateMapping(mapping);
  }
  
  // Check for overlaps
  checkOverlaps(mappings);
  
  // Sort mappings by container start
  const sortedMappings = [...mappings].sort(
    (a, b) => a.containerStart - b.containerStart
  );
  
  // Generate ranges
  const ranges: IdMapRange[] = [];
  let currentContainerStart = 0;
  
  for (let i = 0; i < sortedMappings.length; i++) {
    const mapping = sortedMappings[i];
    const containerStart = mapping.containerStart;
    const containerEnd = mapping.containerEnd;
    const hostStart = mapping.hostStart;
    const hostEnd = mapping.hostEnd;
    const count = containerEnd - containerStart + 1;
    
    // If there's a gap before this mapping, fill it with default mapping
    // but ensure it doesn't conflict with any custom mappings or existing ranges
    if (currentContainerStart < containerStart) {
      const gapCount = containerStart - currentContainerStart;
      const gapHostStart = findNonConflictingHostStart(
        currentContainerStart,
        gapCount,
        sortedMappings,
        ranges
      );
      ranges.push({
        containerStart: currentContainerStart,
        hostStart: gapHostStart,
        count: gapCount,
      });
    }
    
    // Add the custom mapping
    ranges.push({
      containerStart,
      hostStart,
      count,
    });
    
    // Update current position
    currentContainerStart = containerEnd + 1;
  }
  
  // Fill the remaining range with default mapping
  // but ensure it doesn't conflict with any custom mappings or existing ranges
  if (currentContainerStart <= MAX_ID) {
    const remainingCount = MAX_ID - currentContainerStart + 1;
    const remainingHostStart = findNonConflictingHostStart(
      currentContainerStart,
      remainingCount,
      sortedMappings,
      ranges
    );
    ranges.push({
      containerStart: currentContainerStart,
      hostStart: remainingHostStart,
      count: remainingCount,
    });
  }
  
  return ranges;
}

/**
 * Calculates LXC ID mappings for UIDs and GIDs separately.
 */
export function calculateMappings(uidMappings: Mapping[], gidMappings: Mapping[]): {
  uidMappings: IdMapRange[];
  gidMappings: IdMapRange[];
} {
  return {
    uidMappings: calculateMappingsForType(uidMappings),
    gidMappings: calculateMappingsForType(gidMappings),
  };
}

/**
 * Formats ID mappings as lxc.idmap configuration lines
 */
export function formatMappings(
  uidMappings: IdMapRange[],
  gidMappings: IdMapRange[]
): string {
  const lines: string[] = [];

  // Add UID mappings
  for (const range of uidMappings) {
    lines.push(
      `lxc.idmap = u ${range.containerStart} ${range.hostStart} ${range.count}`
    );
  }

  // Add GID mappings
  for (const range of gidMappings) {
    lines.push(
      `lxc.idmap = g ${range.containerStart} ${range.hostStart} ${range.count}`
    );
  }

  return lines.join("\n");
}

/**
 * Generates the complete lxc.idmap configuration from user mappings
 */
export function generateIdMapConfig(uidMappings: Mapping[], gidMappings: Mapping[]): string {
  const { uidMappings: uidRanges, gidMappings: gidRanges } = calculateMappings(uidMappings, gidMappings);
  return formatMappings(uidRanges, gidRanges);
}
