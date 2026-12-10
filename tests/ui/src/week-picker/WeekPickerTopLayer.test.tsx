import { WeekPicker } from '@base-ui/react/week-picker'
import { createRenderer } from '#test-utils'
import { topLayerConformanceTests } from '../top-layer/topLayerConformanceTests'

topLayerConformanceTests({
  render: createRenderer().render,
  parts: WeekPicker,
  name: 'WeekPicker',
  positioned: true,
  root: (props, children, parts) => (
    <parts.Root locale="en-US" {...props}>
      {children}
    </parts.Root>
  ),
  nested: false,
  focus: false,
})
