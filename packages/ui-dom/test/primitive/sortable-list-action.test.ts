// @vitest-environment jsdom
import { describePrimitiveAction } from './action-contract'

describePrimitiveAction({
  title: 'sortableListPrimitive',
  key: 'value',
  actionOption: 'valueChangeAction',
  changeOption: 'onValueChange',
  initial: [],
  values: [['a'], ['b'], ['c']],
  async load() {
    const kernel = await import('@hamur/ui-core/primitive/index')
    const events = await import('@hamur/ui-core/events')
    const module = await import('../../src/sortable-list')
    return {
      kernel,
      primitive: module.sortableListPrimitive,
      root: 'root',
      change: (instance, value) =>
        instance.api.controller
          .getParams()
          .setValue(value, events.createChangeEventDetails('none', new Event('change'))),
    }
  },
})
