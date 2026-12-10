// @vitest-environment jsdom
import { describePrimitiveAction } from './action-contract'

describePrimitiveAction({
  title: 'radioGroupPrimitive',
  key: 'value',
  actionOption: 'valueChangeAction',
  changeOption: 'onValueChange',
  initial: undefined,
  values: ['a', 'b', 'c'],
  async load() {
    const kernel = await import('@hamur/ui-core/primitive/index')
    const events = await import('@hamur/ui-core/events')
    const module = await import('../../src/radio-group')
    return {
      kernel,
      primitive: module.radioGroupPrimitive,
      root: 'root',
      change: (instance, value) =>
        instance.api.setValue(value, events.createChangeEventDetails('none', new Event('change'))),
    }
  },
})
