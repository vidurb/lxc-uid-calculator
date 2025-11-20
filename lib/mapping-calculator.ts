export interface Mapping {
  containerId: number;
  hostId: number;
}

export interface IdMapRange {
  containerStart: number;
  hostStart: number;
  count: number;
}

const MAX_ID = 65535;
const DEFAULT_HOST_START = 100000;

/**
 * Calculates LXC ID mappings for UIDs and GIDs.
 * 
 * The algorithm works as follows:
 * 1. Default mapping: Container 0-65535 → Host 100000-165535
 * 2. For each user-specified mapping (container ID → host ID):
 *    - Split the range around the mapped ID
 *    - Create three segments: before, mapped, after
 * 3. Handle multiple mappings by sorting and merging ranges
 * 4. Generate both UID and GID mappings
 */
export function calculateMappings(mappings: Mapping[]): {
  uidMappings: IdMapRange[];
  gidMappings: IdMapRange[];
} {
  // Sort mappings by container ID
  const sortedMappings = [...mappings].sort(
    (a, b) => a.containerId - b.containerId
  );

  // Validate mappings
  for (const mapping of sortedMappings) {
    if (
      mapping.containerId < 0 ||
      mapping.containerId > MAX_ID ||
      mapping.hostId < 0 ||
      mapping.hostId > MAX_ID
    ) {
      throw new Error(
        `Invalid mapping: IDs must be between 0 and ${MAX_ID}`
      );
    }
  }

  // Check for duplicate container IDs
  const containerIds = new Set<number>();
  for (const mapping of sortedMappings) {
    if (containerIds.has(mapping.containerId)) {
      throw new Error(
        `Duplicate container ID: ${mapping.containerId}`
      );
    }
    containerIds.add(mapping.containerId);
  }

  // Generate ranges
  const ranges: IdMapRange[] = [];
  let currentContainerStart = 0;

  for (let i = 0; i < sortedMappings.length; i++) {
    const mapping = sortedMappings[i];
    const containerId = mapping.containerId;
    const hostId = mapping.hostId;

    // If there's a gap before this mapping, fill it with default mapping
    if (currentContainerStart < containerId) {
      const count = containerId - currentContainerStart;
      const hostStart = DEFAULT_HOST_START + currentContainerStart;
      ranges.push({
        containerStart: currentContainerStart,
        hostStart,
        count,
      });
    }

    // Add the custom mapping (1 ID)
    ranges.push({
      containerStart: containerId,
      hostStart: hostId,
      count: 1,
    });

    // Update current position
    currentContainerStart = containerId + 1;
  }

  // Fill the remaining range with default mapping
  if (currentContainerStart <= MAX_ID) {
    const count = MAX_ID - currentContainerStart + 1;
    const hostStart = DEFAULT_HOST_START + currentContainerStart;
    ranges.push({
      containerStart: currentContainerStart,
      hostStart,
      count,
    });
  }

  // UID and GID mappings are the same
  return {
    uidMappings: ranges,
    gidMappings: ranges,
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
export function generateIdMapConfig(mappings: Mapping[]): string {
  if (mappings.length === 0) {
    // Return default mapping
    return `lxc.idmap = u 0 ${DEFAULT_HOST_START} ${MAX_ID + 1}\nlxc.idmap = g 0 ${DEFAULT_HOST_START} ${MAX_ID + 1}`;
  }

  const { uidMappings, gidMappings } = calculateMappings(mappings);
  return formatMappings(uidMappings, gidMappings);
}

