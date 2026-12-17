// @vitest-environment jsdom
import { describePrimitiveAction } from './action-contract'

describePrimitiveAction({
  title: 'segmentGroupPrimitive',
  key: 'value',
  actionOption: 'valueChangeAction',
  changeOption: 'onValueChange',
  initial: undefined,
  values: ['a', 'b', 'c'],
  async load() {
    const kernel = await import('@hamur/ui-core/primitive/index')
    const events = await import('@hamur/ui-core/events')
    const module = await import('../../src/segment-group')
    return {
      kernel,
      primitive: module.segmentGroupPrimitive,
      root: 'root',
      change: (instance, value) =>
        instance.api.setValue(value, events.createChangeEventDetails('none', new Event('change'))),
    }
  },
})
