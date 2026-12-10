// @vitest-environment jsdom
import { describePrimitiveAction } from './action-contract'

describePrimitiveAction({
  title: 'checkboxPrimitive',
  key: 'checked',
  actionOption: 'checkedChangeAction',
  changeOption: 'onCheckedChange',
  initial: false,
  values: [true, false, true],
  async load() {
    const kernel = await import('@hamur/ui-core/primitive/index')
    const module = await import('../../src/checkbox')
    return {
      kernel,
      primitive: module.checkboxPrimitive,
      root: 'root',
      change: (instance, value) =>
        (instance.api as import('../../src/checkbox').CheckboxApi).changeHiddenInput(
          value,
          new Event('change'),
        ),
    }
  },
})
