// @vitest-environment jsdom
import { describePrimitiveAction } from './action-contract'

describePrimitiveAction({
  title: 'editablePrimitive',
  key: 'value',
  actionOption: 'valueChangeAction',
  changeOption: 'onValueChange',
  initial: '',
  values: ['a', 'b', 'c'],
  async load() {
    const kernel = await import('@hamur/ui-core/primitive/index')
    const events = await import('@hamur/ui-core/events')
    const module = await import('../../src/editable')
    return {
      kernel,
      primitive: module.editablePrimitive,
      root: 'root',
      change: (instance, value) =>
        instance.api.change(
          'value',
          value,
          events.createChangeEventDetails('none', new Event('change')),
        ),
    }
  },
})
