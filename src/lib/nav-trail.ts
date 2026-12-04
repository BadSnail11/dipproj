const STORAGE_KEY = "depmap-nav-trail";

let trail: string[] = [];
let loaded = false;
const listeners = new Set<() => void>();

function readStorage(): string[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string");
  } catch {
    return [];
  }
}

function writeStorage(next: string[]) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // sessionStorage может быть недоступен
  }
}

function emit() {
  listeners.forEach((listener) => listener());
}

export function subscribeNavTrail(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function previousHref(): string | null {
  return trail.length >= 2 ? trail[trail.length - 2] : null;
}

/** Ближайший адрес снаружи раздела, не считая текущей страницы. */
export function previousOutside(prefix: string): string | null {
  for (let i = trail.length - 2; i >= 0; i -= 1) {
    const path = trail[i].split("?")[0] || "/";
    if (!path.startsWith(prefix)) return trail[i];
  }
  return null;
}

/** Запоминает переход. Возврат на предыдущий адрес снимает текущий с хвоста. */
export function recordHref(href: string) {
  let restored = false;
  if (!loaded && typeof window !== "undefined") {
    loaded = true;
    const stored = readStorage();
    if (stored.length) {
      trail = stored;
      restored = true;
    }
  }

  const last = trail[trail.length - 1];
  if (last === href) {
    if (restored) emit();
    return;
  }

  const prev = trail[trail.length - 2];
  if (prev === href) {
    trail = trail.slice(0, -1);
  } else {
    trail = [...trail, href].slice(-40);
  }
  writeStorage(trail);
  emit();
}

export function backTitle(href: string): string {
  const path = href.split("?")[0] || "/";
  if (path === "/map" || path.startsWith("/map/")) return "К карте";
  if (path.startsWith("/search")) return "К трассам";
  if (path.startsWith("/edges/")) return "К зависимости";
  if (path.startsWith("/traces/")) return "К трассе";
  if (path.startsWith("/violations")) return "К нарушениям";
  if (path.startsWith("/operations")) return "К сервисам";
  if (path.startsWith("/compare")) return "К сравнению";
  if (path.startsWith("/config") || path.startsWith("/thresholds")) return "К конфигурации";
  if (path.startsWith("/account")) return "В кабинет";
  if (path === "/investigations" || path === "/investigations/") return "К расследованиям";
  if (path.startsWith("/investigations/")) return "К расследованию";
  if (path === "/users" || path === "/users/") return "К списку";
  if (path.startsWith("/users/new")) return "К приглашению";
  if (path.startsWith("/users/")) return "К карточке";
  return "Назад";
}
