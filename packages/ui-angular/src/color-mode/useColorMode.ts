import { DestroyRef, PLATFORM_ID, afterNextRender, computed, inject, signal } from '@angular/core'
import type { Signal } from '@angular/core'
import type { ColorModePreference, ColorModeValue } from '@hamur/ui-core'
import type { ColorMode } from '@hamur/ui-dom/color-mode'

export interface UseColorModeOptions {
  /**
   * The choice the server read (`readColorModeCookie`), for the server's render and the first
   * client render. Pass the same value in both; without it, `defaultPreference` is used.
   */
  serverPreference?: ColorModePreference | null | undefined
}

export interface UseColorModeReturnValue {
  preference: Signal<ColorModePreference>
  mode: Signal<ColorModeValue | undefined>
  systemMode: Signal<ColorModeValue | undefined>
  forced: Signal<boolean>
  setPreference: ColorMode['setPreference']
}

/**
 * The state of a `createColorMode` store as signals, and `setPreference`. Call from an injection
 * context (a constructor or a field initializer): it stops following the store through
 * `DestroyRef`.
 *
 * On the server and in the first client render the signals hold the server snapshot; they follow the
 * store after that render.
 *
 * @public
 */
export function useColorMode(
  colorMode: ColorMode,
  options: UseColorModeOptions = {},
): UseColorModeReturnValue {
  const state = signal(colorMode.getServerSnapshot(options.serverPreference))

  if (inject(PLATFORM_ID) !== 'server') {
    let unsubscribe: (() => void) | undefined
    afterNextRender(() => {
      state.set(colorMode.getSnapshot())
      unsubscribe = colorMode.subscribe((next) => state.set(next))
    })
    inject(DestroyRef).onDestroy(() => unsubscribe?.())
  }

  return {
    preference: computed(() => state().preference),
    mode: computed(() => state().mode),
    systemMode: computed(() => state().systemMode),
    forced: computed(() => state().forced),
    setPreference: colorMode.setPreference,
  }
}
