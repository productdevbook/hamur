/** `@base-ui/react/color-mode` for the neutral layer: Web Components have no hook, so the host reads the store itself, as an app does. */
import { useEffect, useState } from 'react'
import type { ColorMode } from '../../../src/color-mode'

export { createColorMode } from '../../../src/color-mode'

/** The layer has no `renderToString` for custom elements. */
export const hasServerRender = false

export function ColorModeHost({
  colorMode,
  view,
}: {
  colorMode: ColorMode
  view: (state: object) => unknown
}) {
  const [, setVersion] = useState(0)
  useEffect(() => {
    const render = () => setVersion((version) => version + 1)
    const unsubscribe = colorMode.subscribe(render)
    render()
    return unsubscribe
  }, [colorMode.subscribe])
  return view({ ...colorMode.getSnapshot(), setPreference: colorMode.setPreference })
}
