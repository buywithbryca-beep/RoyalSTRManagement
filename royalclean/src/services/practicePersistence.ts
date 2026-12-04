// Browser owned practice data. No production data, remote calls or platform service.
// Prefer durable localStorage; import a previous tab save only when no durable value exists.
// Verification happens before old tab data can be retired.
const migrated = new Set<string>();
export const practicePersistence: Pick<
  Storage,
  "getItem" | "setItem" | "removeItem"
> = {
  getItem(key) {
    const current = window.localStorage.getItem(key);
    if (current !== null || migrated.has(key)) return current;
    const previous = window.sessionStorage.getItem(key);
    if (previous === null) return null;
    window.localStorage.setItem(key, previous);
    if (window.localStorage.getItem(key) !== previous)
      throw new Error("Practice draft migration was not verified.");
    migrated.add(key);
    // Remove the legacy copy only after a verified durable import to avoid resurrection after reset.
    window.sessionStorage.removeItem(key);
    return previous;
  },
  setItem(key, value) {
    window.localStorage.setItem(key, value);
  },
  removeItem(key) {
    window.localStorage.removeItem(key);
    window.sessionStorage.removeItem(key);
    migrated.add(key);
  },
};
