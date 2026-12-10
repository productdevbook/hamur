import { computed, defineComponent, provide } from 'vue'
import type { PropType } from 'vue'
import { MenuRadioGroupKey } from '../../../src/menu'

interface RadioGroupContext {
  value: unknown
  setValue(value: unknown, details: unknown): void
  disabled: boolean
}

/** The upstream conformance tests wrap a part in the context provider: the same key here. */
export const MenuRadioGroupContext = {
  Provider: defineComponent({
    name: 'TestMenuRadioGroupContext',
    props: { value: Object as PropType<RadioGroupContext> },
    setup(props, { slots }) {
      provide(MenuRadioGroupKey, {
        value: computed(() => props.value?.value),
        setValue: (value, details) => props.value?.setValue(value, details),
        disabled: computed(() => props.value?.disabled ?? false),
      })
      return () => slots.default?.()
    },
  }),
}
