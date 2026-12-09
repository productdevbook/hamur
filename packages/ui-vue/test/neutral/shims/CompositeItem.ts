import { defineComponent } from 'vue'
import type { PropType } from 'vue'
import { useCompositeItem } from '../../../src/composite'
import { ATTRS, renderElement } from '../../../src/useRender'

/**
 * Upstream's `CompositeItem`: an item of the composite root above it. `props` are merged into the
 * element, as a `render` function passes them on.
 */
export const CompositeItem = defineComponent({
  name: 'TestCompositeItem',
  inheritAttrs: false,
  props: {
    tag: { type: String, default: 'div' },
    props: { type: Array as PropType<Record<string, any>[]>, default: undefined },
  },
  setup(props, { attrs, slots }) {
    const item = useCompositeItem()
    return () =>
      renderElement(props.tag, {
        attrs,
        ref: (element: HTMLElement | null) => item.ref(element),
        props: [item.getProps(), ...(props.props ?? []), ATTRS],
        children: () => slots.default?.(),
      })
  },
})
