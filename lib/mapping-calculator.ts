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
    if (currentContainerStart < containerStart) {
      const gapCount = containerStart - currentContainerStart;
      const gapHostStart = DEFAULT_HOST_START + currentContainerStart;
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
  if (currentContainerStart <= MAX_ID) {
    const remainingCount = MAX_ID - currentContainerStart + 1;
    const remainingHostStart = DEFAULT_HOST_START + currentContainerStart;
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
