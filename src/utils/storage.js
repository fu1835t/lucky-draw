const STORAGE_KEY = 'lucky_draw_app_v1';

export function createId(prefix = 'id') {
  if (typeof window !== 'undefined' && window.crypto?.randomUUID) {
    return `${prefix}-${window.crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createMembersFromNames(names) {
  return names.map((name) => ({
    id: createId('m'),
    name: name.trim(),
    enabled: true,
  }));
}

export const SAMPLE_LIST_TEMPLATES = [
  {
    name: '示範班級名單（16 人）',
    names: [
      '陳宥廷', '林品妤', '黃柏翰', '張語彤',
      '李承恩', '王詩涵', '吳宇軒', '蔡欣妍',
      '劉冠宇', '許芷若', '鄭宇澤', '謝宜蓁',
      '郭子翔', '周詠晴', '洪楷翔', '徐晨曦',
    ],
  },
  {
    name: '部門活動抽獎（12 人）',
    names: [
      'Alice 研發部', 'Bob 設計部', 'Carol 產品部', 'David 營運部',
      'Eva 行銷部', 'Frank 工程部', 'Grace 財務部', 'Henry 人資部',
      'Iris 客服部', 'Jason 業務部', 'Kelly 數據部', 'Leo 專案部',
    ],
  },
];

export function createInitialState() {
  const defaultTemplate = SAMPLE_LIST_TEMPLATES[0];
  const defaultListId = createId('list');
  const now = Date.now();

  return {
    activeListId: defaultListId,
    lists: [
      {
        id: defaultListId,
        name: defaultTemplate.name,
        members: createMembersFromNames(defaultTemplate.names),
        createdAt: now,
        updatedAt: now,
      },
    ],
    drawHistory: [],
    excludedFromPoolIdsByList: {},
    groupingStateByList: {},
    preferences: {
      theme: 'light',
      soundEnabled: true,
      stageMode: false,
    },
  };
}

export function loadAppState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.lists) || parsed.lists.length === 0) {
      return createInitialState();
    }
    const validActive = parsed.lists.some((l) => l.id === parsed.activeListId)
      ? parsed.activeListId
      : parsed.lists[0].id;

    return {
      activeListId: validActive,
      lists: parsed.lists,
      drawHistory: Array.isArray(parsed.drawHistory) ? parsed.drawHistory : [],
      excludedFromPoolIdsByList: parsed.excludedFromPoolIdsByList || {},
      groupingStateByList: parsed.groupingStateByList || {},
      preferences: {
        theme: parsed.preferences?.theme === 'dark' ? 'dark' : 'light',
        soundEnabled: parsed.preferences?.soundEnabled !== false,
        stageMode: Boolean(parsed.preferences?.stageMode),
      },
    };
  } catch {
    return createInitialState();
  }
}

export function saveAppState(state) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

/**
 * Download rows as a UTF-8 BOM CSV file so Excel renders Traditional Chinese cleanly.
 */
export function downloadCsv(filename, rows) {
  const escapeCell = (value) => {
    const str = String(value ?? '');
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvBody = rows.map((row) => row.map(escapeCell).join(',')).join('\r\n');
  const blob = new Blob([`\uFEFF${csvBody}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
