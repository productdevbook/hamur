import { TreeSelect } from '@base-ui/react/tree-select'
import { createRenderer } from '#test-utils'
import { topLayerConformanceTests } from '../top-layer/topLayerConformanceTests'

const DATA = { items: ['docs'], getItemChildren: () => undefined }

topLayerConformanceTests({
  render: createRenderer().render,
  parts: TreeSelect,
  name: 'TreeSelect',
  positioned: true,
  root: (props, children, parts) => (
    <parts.Root {...DATA} {...props}>
      {children}
    </parts.Root>
  ),
  close: null,
  nested: false,
  focus: false,
})
