// @vitest-environment jsdom
import { describePrimitiveAction } from './action-contract'

describePrimitiveAction({
  title: 'tagsInputPrimitive',
  key: 'value',
  actionOption: 'valueChangeAction',
  changeOption: 'onValueChange',
  initial: [],
  values: [['a'], ['b'], ['c']],
  async load() {
    const kernel = await import('@hamur/ui-core/primitive/index')
    const core = await import('@hamur/ui-core')
    const module = await import('../../src/tags-input')
    return {
      kernel,
      primitive: module.tagsInputPrimitive,
      root: 'root',
      change: (instance, value) =>
        instance.api.runtime.controller.change(
          value,
          core.createTagsInputChangeDetails('none', new Event('change'), {}),
        ),
    }
  },
})
