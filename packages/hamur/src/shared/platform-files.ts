const KEY = Symbol.for("hamur.platform-files")

type Registry = { [KEY]?: WeakSet<object> }

/** Notes that the platform of this build context answers public files before the app, so no route rule runs for them. */
export function markPlatformFiles(hamur: object): void {
  ;((globalThis as Registry)[KEY] ??= new WeakSet()).add(hamur)
}

export const hasPlatformFiles = (hamur: object): boolean => (globalThis as Registry)[KEY]?.has(hamur) ?? false
