// @vitest-environment jsdom
import { describePrimitiveAction } from './action-contract'

describePrimitiveAction({
  title: 'toggleGroupPrimitive',
  key: 'value',
  actionOption: 'valueChangeAction',
  changeOption: 'onValueChange',
  initial: [],
  values: [['a'], ['b'], ['c']],
  async load() {
    const kernel = await import('@hamur/ui-core/primitive/index')
    const events = await import('@hamur/ui-core/events')
    const module = await import('../../src/toggle-group')
    return {
      kernel,
      primitive: module.toggleGroupPrimitive,
      root: 'root',
      change: (instance, value) =>
        instance.api.setGroupValue(
          (value as string[])[0],
          true,
          events.createChangeEventDetails('none', new Event('click')),
        ),
    }
  },
})
