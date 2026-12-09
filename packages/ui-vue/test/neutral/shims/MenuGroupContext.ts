import { defineComponent, provide } from 'vue'
import type { PropType } from 'vue'
import { MenuGroupKey } from '../../../src/menu'

/** The upstream conformance tests wrap a part in the context provider: the same key here. */
export const MenuGroupContext = {
  Provider: defineComponent({
    name: 'TestMenuGroupContext',
    props: { value: Function as PropType<(next: any) => void> },
    setup(props, { slots }) {
      provide(MenuGroupKey, (next) => props.value?.(next))
      return () => slots.default?.()
    },
  }),
}
