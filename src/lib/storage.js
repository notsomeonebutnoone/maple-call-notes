import { exampleCall, DEFAULT_SETTINGS } from './example.js';

const KEY = 'maple-call-notes:v1';

const localDate = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const newCall = (settings = DEFAULT_SETTINGS) => ({
  id: `call-${Date.now().toString(36)}`,
  notes: '',
  settings: { ...settings, client: '', callDate: localDate() },
  statuses: {},
  edits: {},
  emailOverride: null,
  updatedAt: Date.now(),
});

export function loadState() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw && Array.isArray(raw.calls) && raw.calls.length) {
      const activeId = raw.calls.some((c) => c.id === raw.activeId) ? raw.activeId : raw.calls[0].id;
      return { calls: raw.calls.map((c) => ({ edits: {}, statuses: {}, ...c })), activeId };
    }
  } catch {
    /* storage unavailable or corrupt: start fresh */
  }
  const first = exampleCall();
  return { calls: [first], activeId: first.id };
}

export function saveState(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* private mode or full storage: keep working in memory */
  }
}
