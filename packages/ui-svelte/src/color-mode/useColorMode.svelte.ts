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
  readonly preference: ColorModePreference
  readonly mode: ColorModeValue | undefined
  readonly systemMode: ColorModeValue | undefined
  readonly forced: boolean
  setPreference: ColorMode['setPreference']
}

/**
 * The state of a `createColorMode` store, and `setPreference`: `useColorMode(colorMode).mode`.
 *
 * Call it during component setup. The fields are reactive getters, so read them from the returned
 * object rather than destructuring them. Until the component has mounted (on the server, and in the
 * first client render) they hold the server snapshot.
 */
export function useColorMode(
  colorMode: ColorMode,
  options: UseColorModeOptions = {},
): UseColorModeReturnValue {
  let state = $state.raw<ColorModeState>(colorMode.getServerSnapshot(options.serverPreference))

  $effect(() => {
    state = colorMode.getSnapshot()
    return colorMode.subscribe((next) => {
      state = next
    })
  })

  return {
    get preference() {
      return state.preference
    },
    get mode() {
      return state.mode
    },
    get systemMode() {
      return state.systemMode
    },
    get forced() {
      return state.forced
    },
    setPreference: colorMode.setPreference,
  }
}
