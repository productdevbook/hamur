import { Cascader } from '@base-ui/react/cascader'
import { createRenderer } from '#test-utils'
import { topLayerConformanceTests } from '../top-layer/topLayerConformanceTests'

const DATA = { items: ['asia'], getItemChildren: () => undefined }

topLayerConformanceTests({
  render: createRenderer().render,
  parts: Cascader,
  name: 'Cascader',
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
