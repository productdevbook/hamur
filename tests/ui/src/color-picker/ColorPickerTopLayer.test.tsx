import { ColorPicker } from '@base-ui/react/color-picker'
import { createRenderer } from '#test-utils'
import { topLayerConformanceTests } from '../top-layer/topLayerConformanceTests'

topLayerConformanceTests({
  render: createRenderer().render,
  parts: ColorPicker,
  name: 'ColorPicker',
  positioned: true,
  root: (props, children, parts) => (
    <parts.Root aria-label="Background" locale="en-US" {...props}>
      {children}
    </parts.Root>
  ),
  nested: false,
  focus: false,
})
