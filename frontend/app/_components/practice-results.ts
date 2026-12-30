// A practice result waits on this device until the server has it, so a lost connection never loses a day's practice.
// Each one has its own id, and the server counts an id once, however often it is sent.
type PracticeResult = { id: string; answered: number; correct: number };

const keyOf = (accountId: string) => `shivir-practice-unsaved:${accountId}`;
// Used when the browser does not allow storage.
const held = new Map<string, PracticeResult[]>();

export function waitingResults(accountId: string): PracticeResult[] {
  const kept = held.get(accountId);
  if (kept) return kept;
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(keyOf(accountId)) ?? "[]");
    return Array.isArray(saved) ? saved as PracticeResult[] : [];
  } catch {
    return [];
  }
}

function store(accountId: string, results: PracticeResult[]) {
  try {
    if (results.length) localStorage.setItem(keyOf(accountId), JSON.stringify(results));
    else localStorage.removeItem(keyOf(accountId));
    held.delete(accountId);
  } catch {
    held.set(accountId, results);
  }
}

export function holdResult(accountId: string, result: PracticeResult) {
  store(accountId, [...waitingResults(accountId), result].slice(-20));
}

// Oldest first. Returns how many are still waiting.
export async function saveWaiting(accountId: string, sendOne: (result: PracticeResult) => Promise<{ ok: boolean; status: number }>) {
  for (const result of waitingResults(accountId)) {
    const { ok, status } = await sendOne(result);
    // A result the server calls invalid would block the others forever.
    if (!ok && status !== 400) break;
    store(accountId, waitingResults(accountId).filter(({ id }) => id !== result.id));
  }
  return waitingResults(accountId).length;
}
