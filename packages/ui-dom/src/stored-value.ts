import { createCookie, readCookie } from '@hamur/ui-core/cookie'
import { addEventListener } from '@hamur/ui-utils/addEventListener'

export interface StoredValueOptions {
  /** `null` keeps nothing. */
  storageKey: string | null
  storage: 'local' | 'cookie'
}

export interface StoredValue<T> {
  /** The value kept in this browser, `null` for none. */
  read(): T | null
  /** Keeps the value's text and sends it to the other tabs. */
  write(raw: string): void
  /**
   * `onReceive` gets what another tab wrote, `null` for one it removed, and what storage holds when
   * the page comes back from the back/forward cache, unless this tab could not keep its own value.
   */
  watch(onReceive: (value: T | null, event: Event) => void): () => void
}

/** A value kept in `localStorage` or a cookie, in step with the other tabs. */
export function createStoredValue<T>(
  win: Window,
  { storageKey, storage }: StoredValueOptions,
  /** A stored text, or what another tab sent, read back; `null` when it is absent or malformed. */
  parse: (raw: unknown) => T | null,
): StoredValue<T> {
  const isCookie = storage === 'cookie'
  let kept = true
  let channel: BroadcastChannel | undefined

  const readRaw = () => {
    try {
      if (storageKey === null) return null
      return isCookie
        ? readCookie(win.document.cookie, storageKey)
        : win.localStorage.getItem(storageKey)
    } catch {
      return null
    }
  }

  return {
    read: () => parse(readRaw()),
    write(raw) {
      if (storageKey === null) return
      try {
        if (isCookie) win.document.cookie = createCookie(storageKey, raw)
        else win.localStorage.setItem(storageKey, raw)
      } catch {
        // Storage can be full or blocked; `kept` says so.
      }
      kept = readRaw() === raw
      channel?.postMessage(raw)
    },
    watch(onReceive) {
      if (storageKey === null) return () => {}
      const stopRestore = addEventListener(win, 'pageshow', (event) => {
        if (event.persisted && kept) onReceive(parse(readRaw()), event)
      })
      const stopSync = addEventListener(win, 'storage', (event) => {
        if (isCookie || (event.key !== storageKey && event.key !== null)) return
        if (event.storageArea !== win.localStorage) return
        kept = true
        onReceive(parse(event.newValue), event)
      })
      if (isCookie && typeof BroadcastChannel !== 'undefined') {
        // The message carries the value: the cookie may not have reached this tab yet.
        channel = new BroadcastChannel(storageKey)
        channel.onmessage = (event) => {
          const value = parse(event.data)
          if (value === null) return
          kept = true
          onReceive(value, event)
        }
      }
      return () => {
        stopRestore()
        stopSync()
        channel?.close()
      }
    },
  }
}
