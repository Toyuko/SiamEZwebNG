const KEY = "siamez.workCenter.query";

export function rememberWorkCenterQuery(search: string) {
  try {
    sessionStorage.setItem(KEY, search);
  } catch {
    // Private mode or disabled storage.
  }
}

export function recallWorkCenterQuery() {
  try {
    return sessionStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}
