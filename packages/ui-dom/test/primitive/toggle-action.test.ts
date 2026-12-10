// @vitest-environment jsdom
import { describePrimitiveAction } from './action-contract'

describePrimitiveAction({
  title: 'togglePrimitive',
  key: 'pressed',
  actionOption: 'pressedChangeAction',
  changeOption: 'onPressedChange',
  initial: false,
  values: [true, false, true],
  async load() {
    const module = await import('../../../ui-core/src/toggle')
    return {
      primitive: module.togglePrimitive,
      root: 'root',
      change: (instance) => instance.api.toggle(),
    }
  },
})
