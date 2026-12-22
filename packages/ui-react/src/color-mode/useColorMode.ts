import * as React from 'react'
import { useSyncExternalStore } from 'use-sync-external-store/shim'
import type { ColorModePreference, ColorModeState } from '@hamur/ui-core'
import type { ColorMode } from '@hamur/ui-dom/color-mode'

export interface UseColorModeOptions {
  /**
   * The choice the server read (`readColorModeCookie`), for the server's render and the first
   * client render. Pass the same value in both; without it, `defaultPreference` is used.
   */
  serverPreference?: ColorModePreference | null | undefined
}

export interface UseColorModeReturnValue extends ColorModeState {
  setPreference: ColorMode['setPreference']
}

/** The state of a `createColorMode` store, and `setPreference`. */
export function useColorMode(
  colorMode: ColorMode,
  options: UseColorModeOptions = {},
): UseColorModeReturnValue {
  const { serverPreference } = options
  const state = useSyncExternalStore(colorMode.subscribe, colorMode.getSnapshot, () =>
    colorMode.getServerSnapshot(serverPreference),
  )

  return React.useMemo(
    () => ({ ...state, setPreference: colorMode.setPreference }),
    [state, colorMode],
  )
}
