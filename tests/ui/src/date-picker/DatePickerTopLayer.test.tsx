import { DatePicker } from '@base-ui/react/date-picker'
import { createRenderer } from '#test-utils'
import { topLayerConformanceTests } from '../top-layer/topLayerConformanceTests'

topLayerConformanceTests({
  render: createRenderer().render,
  parts: DatePicker,
  name: 'DatePicker',
  positioned: true,
  root: (props, children, parts) => (
    <parts.Root locale="en-US" {...props}>
      {children}
    </parts.Root>
  ),
  trigger: (testId, parts) => (
    <parts.Control aria-label="Date">
      <parts.Input aria-label="Date" />
      <parts.Trigger data-testid={testId}>Open</parts.Trigger>
    </parts.Control>
  ),
  nested: false,
  focus: false,
})
