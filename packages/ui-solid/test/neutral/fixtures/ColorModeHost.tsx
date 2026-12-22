import { createMemo, untrack } from 'solid-js'
import { useColorMode } from '../../../src/color-mode'
import type { ColorMode } from '../../../src/color-mode'
import { converter, renderList } from '../tree'

/** Calls the hook as a Solid component does and renders the neutral elements `view` returns. */
export function ColorModeHost(props: {
  colorMode: ColorMode
  serverPreference?: 'light' | 'dark' | 'system' | null
  view: (state: object) => unknown
}) {
  const color = untrack(() =>
    useColorMode(props.colorMode, { serverPreference: props.serverPreference }),
  )
  const tree = createMemo(
    () => {
      const state = {
        preference: color.preference(),
        mode: color.mode(),
        systemMode: color.systemMode(),
        forced: color.forced(),
        setPreference: color.setPreference,
      }
      return converter.node(props.view(state))
    },
    { equals: false },
  )
  return renderList(tree) as any
}
