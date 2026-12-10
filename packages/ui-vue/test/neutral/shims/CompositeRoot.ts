import { defineComponent } from 'vue'
import type { PropType } from 'vue'
import { useCompositeRoot } from '../../../src/composite'
import { ATTRS, renderElement } from '../../../src/useRender'

/**
 * Upstream's `CompositeRoot`, which its Combobox tests render around a combobox input: the roving
 * focus and arrow key navigation of the items below it, on `useCompositeRoot`.
 */
export const CompositeRoot = defineComponent({
  name: 'TestCompositeRoot',
  inheritAttrs: false,
  props: {
    orientation: {
      type: String as PropType<'horizontal' | 'vertical' | 'both'>,
      default: undefined,
    },
    tag: { type: String, default: 'div' },
  },
  setup(props, { attrs, slots }) {
    const root = useCompositeRoot(() => ({ orientation: props.orientation }))
    return () =>
      root.wrap(
        renderElement(props.tag, {
          attrs,
          ref: (element: HTMLElement | null) => root.setRootElement(element),
          props: [root.props, ATTRS],
          children: () => slots.default?.(),
        }),
      )
  },
})
