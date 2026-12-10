import { defineComponent, provide } from 'vue'
import type { PropType } from 'vue'
import { CompositeRootKey } from '../../../src/composite'
import type { CompositeRootContextValue } from '../../../src/composite'

/** The upstream Toolbar tests provide a stub composite root: the same key here. */
export const CompositeRootContext = {
  Provider: defineComponent({
    name: 'TestCompositeRootContext',
    props: { value: Object as PropType<CompositeRootContextValue> },
    setup(props, { slots }) {
      provide(CompositeRootKey, props.value)
      return () => slots.default?.()
    },
  }),
}
