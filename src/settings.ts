const key = 'template-web:settings';
const version = 1;
const nameLimit = 40;

export type Settings = { readonly name: string };

type Stored = { readonly version: number; readonly name?: unknown };

function isStored(value: unknown): value is Stored {
  return (
    typeof value === 'object' &&
    value !== null &&
    'version' in value &&
    typeof value.version === 'number'
  );
}

function read(): Stored | undefined {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
    return isStored(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

/** Returns what was stored, or the defaults when it is missing, damaged or newer than this version. */
export function loadSettings(): Settings {
  const stored = read();
  if (stored?.version !== version || typeof stored.name !== 'string') {
    return { name: '' };
  }
  return { name: stored.name.slice(0, nameLimit) };
}

/** Returns false when nothing was stored: the browser refused, or the data belongs to a newer version. */
export function saveSettings(settings: Settings): boolean {
  if ((read()?.version ?? version) > version) {
    return false;
  }
  try {
    localStorage.setItem(key, JSON.stringify({ version, ...settings }));
    return true;
  } catch {
    return false;
  }
}
