import {
  computed,
  getCurrentInstance,
  getCurrentScope,
  onMounted,
  onScopeDispose,
  shallowRef,
} from 'vue'
import type { ComputedRef, EffectScope } from 'vue'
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
  preference: ComputedRef<ColorModePreference>
  mode: ComputedRef<ColorModeValue | undefined>
  systemMode: ComputedRef<ColorModeValue | undefined>
  forced: ComputedRef<boolean>
  setPreference: ColorMode['setPreference']
}

/**
 * The state of a `createColorMode` store as read-only refs, and `setPreference`.
 *
 * Before the component mounts (on the server, and in the first client render) the refs hold the
 * server snapshot. They follow the store from mount to unmount. Called outside a component (in an
 * effect scope), it follows the store at once in a browser, until the scope stops.
 */
export function useColorMode(
  colorMode: ColorMode,
  options: UseColorModeOptions = {},
): UseColorModeReturnValue {
  const state = shallowRef<ColorModeState>(colorMode.getServerSnapshot(options.serverPreference))
  let unsubscribe: (() => void) | undefined

  function connect() {
    state.value = colorMode.getSnapshot()
    unsubscribe = colorMode.subscribe((next) => {
      state.value = next
    })
  }

  // In `setup` the active scope is the instance's own (`scope` is not in Vue's public types).
  const instance = getCurrentInstance()
  if (instance && getCurrentScope() === (instance as { scope?: EffectScope }).scope) {
    onMounted(connect)
  } else if (typeof document !== 'undefined') {
    connect()
  }
  onScopeDispose(() => unsubscribe?.())

  return {
    preference: computed(() => state.value.preference),
    mode: computed(() => state.value.mode),
    systemMode: computed(() => state.value.systemMode),
    forced: computed(() => state.value.forced),
    setPreference: colorMode.setPreference,
  }
}
