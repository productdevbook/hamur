/**
 * `@base-ui/react/wheel-picker` for the neutral layer: a test passes React's function child
 * `(item)`, and Vue's Column takes a default slot given `{ item }`.
 */
import { defineComponent, h } from 'vue'
import { WheelPicker as VueWheelPicker } from '../../../src/wheel-picker'

export * from '../../../src/wheel-picker'

const Column = defineComponent({
  name: 'WheelPickerColumn',
  inheritAttrs: false,
  setup(_, { attrs, slots }) {
    return () =>
      h(VueWheelPicker.Column as any, attrs, {
        default: ({ item }: { item: unknown }) => slots.default?.(item),
      })
  },
})

export const WheelPicker = { ...VueWheelPicker, Column }
