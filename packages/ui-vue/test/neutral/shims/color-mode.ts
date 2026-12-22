/** `@base-ui/react/color-mode` for the neutral layer: a Vue component that calls the composable in its setup. */
import { defineComponent } from 'vue'
import type { PropType } from 'vue'
import { useColorMode } from '../../../src/color-mode'
import type { ColorMode } from '../../../src/color-mode'
import { converter } from '../adapter'

export { createColorMode } from '../../../src/color-mode'

export const ColorModeHost = defineComponent({
  name: 'ColorModeHost',
  props: {
    colorMode: { type: Object as PropType<ColorMode>, required: true },
    serverPreference: { type: String as PropType<'light' | 'dark' | 'system'>, default: undefined },
    view: { type: Function as PropType<(state: object) => unknown>, required: true },
  },
  setup(props) {
    const color = useColorMode(props.colorMode, { serverPreference: props.serverPreference })
    return () =>
      converter.node(
        props.view({
          preference: color.preference.value,
          mode: color.mode.value,
          systemMode: color.systemMode.value,
          forced: color.forced.value,
          setPreference: color.setPreference,
        }),
      )
  },
})
