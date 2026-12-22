import { createEffect, createSignal, untrack } from 'solid-js'
import type { ColorModePreference, ColorModeState, ColorModeValue } from '@hamur/ui-core'
import type { ColorMode } from '@hamur/ui-dom/color-mode'

export interface UseColorModeOptions {
  /**
   * The choice the server read (`readColorModeCookie`), for the server's render and the first
   * client render. Pass the same value in both; without it, `defaultPreference` is used.
   */
  serverPreference?: ColorModePreference | null | undefined
}

export interface UseColorModeReturnValue {
  preference: () => ColorModePreference
  mode: () => ColorModeValue | undefined
  systemMode: () => ColorModeValue | undefined
  forced: () => boolean
  setPreference: ColorMode['setPreference']
}

/**
 * The state of a `createColorMode` store as accessors, and `setPreference`.
 *
 * Until the component has mounted (on the server, and in the first client render) they hold the
 * server snapshot. They follow the store from mount until the owner is disposed.
 */
export function useColorMode(
  colorMode: ColorMode,
  options: UseColorModeOptions = {},
): UseColorModeReturnValue {
  const [state, setState] = createSignal<ColorModeState>(
    untrack(() => colorMode.getServerSnapshot(options.serverPreference)),
  )

  createEffect(
    () => colorMode,
    (store) => {
      setState(store.getSnapshot())
      return store.subscribe((next) => setState(next))
    },
  )

  return {
    preference: () => state().preference,
    mode: () => state().mode,
    systemMode: () => state().systemMode,
    forced: () => state().forced,
    setPreference: colorMode.setPreference,
  }
}
