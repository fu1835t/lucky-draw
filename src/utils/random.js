/**
 * Generate a uniformly distributed random integer in [0, max).
 */
export function secureRandomInt(max) {
  if (max <= 1) return 0;
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const limit = Math.floor(0xffffffff / max) * max;
    const arr = new Uint32Array(1);
    let value;
    do {
      window.crypto.getRandomValues(arr);
      value = arr[0];
    } while (value >= limit);
    return value % max;
  }
  return Math.floor(Math.random() * max);
}

/**
 * Return a new shuffled array using Fisher-Yates algorithm.
 */
export function shuffleArray(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = secureRandomInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Pick `count` unique items from `pool` (or with replacement if allowRepeat is true).
 */
export function pickRandomMembers(pool, count, allowRepeat = false) {
  if (!pool.length || count <= 0) return [];
  if (!allowRepeat) {
    const clamped = Math.min(count, pool.length);
    return shuffleArray(pool).slice(0, clamped);
  }
  const picked = [];
  for (let i = 0; i < count; i += 1) {
    picked.push(pool[secureRandomInt(pool.length)]);
  }
  return picked;
}

/**
 * Parse raw pasted text separated by newlines, commas, semicolons, or tabs.
 */
export function parseNamesInput(rawText) {
  if (!rawText) return [];
  return rawText
    .split(/[\r\n,，;；\t]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * Parse CSV text into a list of member names.
 * Strips quotes and skips common header words on the first row.
 */
export function parseCsvNames(csvText) {
  if (!csvText) return [];
  const cleaned = csvText.replace(/^\uFEFF/, '');
  const lines = cleaned.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (!lines.length) return [];

  const headerWords = new Set(['name', 'names', '姓名', '名稱', '成員', '名單', '人員']);
  const results = [];

  lines.forEach((line, index) => {
    const cells = line
      .split(/[,，\t]/)
      .map((cell) => cell.trim().replace(/^"(.*)"$/, '$1').trim())
      .filter(Boolean);

    if (!cells.length) return;
    if (index === 0 && cells.length >= 1 && headerWords.has(cells[0].toLowerCase())) {
      return;
    }

    if (lines.length === 1 && cells.length > 1) {
      results.push(...cells);
    } else {
      results.push(cells[0]);
    }
  });

  return results;
}

/**
 * Count occurrences of trimmed member names to flag duplicates.
 */
export function getDuplicateStats(members) {
  const counts = new Map();
  members.forEach((m) => {
    const key = m.name.trim();
    counts.set(key, (counts.get(key) || 0) + 1);
  });

  const duplicateNames = new Set();
  let extraCount = 0;
  counts.forEach((count, key) => {
    if (count > 1) {
      duplicateNames.add(key);
      extraCount += count - 1;
    }
  });

  return { duplicateNames, extraCount };
}

/**
 * Create randomized groups from active members.
 * @param {Array} members - Enabled member objects
 * @param {Object} options - { mode: 'byCount' | 'bySize', count: number, size: number, remainderStrategy: 'distribute' | 'separate' }
 */
export function createRandomGroups(members, options) {
  if (!members.length) return [];
  const shuffled = shuffleArray(members);
  const total = shuffled.length;
  const {
    mode = 'byCount',
    count = 2,
    size = 3,
    remainderStrategy = 'distribute',
  } = options;

  let groupSizes = [];

  if (mode === 'byCount') {
    const targetGroups = Math.max(1, Math.min(total, Math.floor(count) || 1));
    const base = Math.floor(total / targetGroups);
    const rem = total % targetGroups;

    if (remainderStrategy === 'separate' && rem > 0) {
      for (let i = 0; i < targetGroups; i += 1) {
        groupSizes.push(base);
      }
      groupSizes.push(rem);
    } else {
      for (let i = 0; i < targetGroups; i += 1) {
        groupSizes.push(base + (i < rem ? 1 : 0));
      }
    }
  } else {
    const targetSize = Math.max(1, Math.min(total, Math.floor(size) || 1));
    const fullGroups = Math.floor(total / targetSize);
    const rem = total % targetSize;

    if (fullGroups === 0) {
      groupSizes = [total];
    } else if (remainderStrategy === 'separate') {
      for (let i = 0; i < fullGroups; i += 1) {
        groupSizes.push(targetSize);
      }
      if (rem > 0) {
        groupSizes.push(rem);
      }
    } else {
      for (let i = 0; i < fullGroups; i += 1) {
        groupSizes.push(targetSize);
      }
      for (let i = 0; i < rem; i += 1) {
        groupSizes[i % fullGroups] += 1;
      }
    }
  }

  let cursor = 0;
  return groupSizes
    .filter((len) => len > 0)
    .map((len, idx) => {
      const slice = shuffled.slice(cursor, cursor + len);
      cursor += len;
      return {
        id: `group-${Date.now()}-${idx}-${secureRandomInt(10000)}`,
        name: `第 ${idx + 1} 組`,
        leaderId: null,
        memberIds: slice.map((m) => m.id),
      };
    });
}
