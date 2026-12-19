// Data pengguna hanya disimpan lokal di browser. Storage yang rusak/non-object diabaikan.
const KEY = "takehome-state-v1";
export function loadState() {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}
export function saveState(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  try {
    localStorage.setItem(KEY, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
