import { defineComponent, provide } from 'vue'
import type { PropType } from 'vue'
import { checkboxPrimitive } from '@hamur/ui-dom/checkbox'
import { instanceKey, usePrimitive } from '../../../src/primitive'
import type { CheckboxRootState } from '../../../src/checkbox'

/** Upstream's Checkbox.Indicator tests provide a stub state: an instance holding it. */
export const CheckboxRootContext = {
  Provider: defineComponent({
    name: 'TestCheckboxRootContext',
    props: { value: Object as PropType<CheckboxRootState> },
    setup(props, { slots }) {
      const instance = usePrimitive(checkboxPrimitive, () => {
        const { checked, disabled, readOnly, required, indeterminate } = props.value!
        return { checked, disabled, readOnly, required, indeterminate } as never
      })
      provide(instanceKey(checkboxPrimitive), instance)
      return () => slots.default?.()
    },
  }),
}
