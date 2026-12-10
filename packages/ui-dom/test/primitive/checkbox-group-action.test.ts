// @vitest-environment jsdom
import { describePrimitiveAction } from './action-contract'

describePrimitiveAction({
  title: 'checkboxGroupPrimitive',
  key: 'value',
  actionOption: 'valueChangeAction',
  changeOption: 'onValueChange',
  initial: [],
  values: [['a'], ['a', 'b'], ['a', 'b', 'c']],
  async load() {
    const kernel = await import('@hamur/ui-core/primitive/index')
    const events = await import('@hamur/ui-core/events')
    const module = await import('@hamur/ui-core/checkbox-group')
    return {
      kernel,
      primitive: module.checkboxGroupPrimitive,
      root: 'root',
      change: (instance, value) =>
        (instance.api as import('@hamur/ui-core/checkbox-group').CheckboxGroupApi).setValue(
          value as string[],
          events.createChangeEventDetails('none', new Event('change')),
        ),
    }
  },
})
