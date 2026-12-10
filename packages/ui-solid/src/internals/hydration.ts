import { createSignal, isHydrating, onSettled } from 'solid-js'
import { isServer } from '@solidjs/web'

/**
 * Whether the part still renders what the server rendered: on the server and through the
 * hydration of its markup, until the part has mounted. A client-only render never does. Call it in
 * the part's body.
 */
export function useIsHydrating(): () => boolean {
  const matching = isServer || isHydrating()
  // `onSettled` does not run on the server, so the server stays hydrating.
  const [settled, setSettled] = createSignal(false)
  onSettled(() => {
    setSettled(true)
  })
  return () => matching && !settled()
}

/**
 * Whether the part has mounted: false on the server and until the render it belongs to settles. A
 * value that measures layout reads it, so it measures again once the part's nodes are in the
 * document, as React's render after a ref commits does.
 */
export function useSettled(): () => boolean {
  const [settled, setSettled] = createSignal(false)
  onSettled(() => {
    setSettled(true)
  })
  return settled
}

/**
 * The locale a part formats with. The server can't know the visitor's locale, so the server and
 * the hydration of its markup format with a fixed one; after that, and in a client-only render, a
 * part uses the given locale or the browser's.
 */
export function resolveFormatLocale(locale: Intl.LocalesArgument | undefined, hydrating: boolean) {
  return locale ?? (hydrating ? 'en-US' : undefined)
}
