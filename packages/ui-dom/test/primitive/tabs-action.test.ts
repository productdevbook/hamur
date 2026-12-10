// @vitest-environment jsdom
import { describePrimitiveAction } from './action-contract'

describePrimitiveAction({
  title: 'tabsPrimitive',
  key: 'value',
  actionOption: 'valueChangeAction',
  changeOption: 'onValueChange',
  initial: 0,
  values: ['a', 'b', 'c'],
  async load() {
    const kernel = await import('@hamur/ui-core/primitive/index')
    const module = await import('../../src/tabs')
    return {
      kernel,
      primitive: module.tabsPrimitive,
      root: 'root',
      change: (instance, value) => instance.api.select(value, new Event('click')),
    }
  },
})
