// @vitest-environment jsdom
import { describePrimitiveAction } from './action-contract'

describePrimitiveAction({
  title: 'ratingPrimitive',
  key: 'value',
  actionOption: 'valueChangeAction',
  changeOption: 'onValueChange',
  initial: null,
  values: [1, 2, 3],
  async load() {
    const kernel = await import('@hamur/ui-core/primitive/index')
    const events = await import('@hamur/ui-core/events')
    const module = await import('../../src/rating')
    return {
      kernel,
      primitive: module.ratingPrimitive,
      root: 'root',
      change: (instance, value) =>
        instance.api.commit(value, events.createChangeEventDetails('none', new Event('change'))),
    }
  },
})
