import { MonthRangePicker } from '@base-ui/react/month-range-picker'
import { createRenderer } from '#test-utils'
import { topLayerConformanceTests } from '../top-layer/topLayerConformanceTests'

topLayerConformanceTests({
  render: createRenderer().render,
  parts: MonthRangePicker,
  name: 'MonthRangePicker',
  positioned: true,
  root: (props, children, parts) => (
    <parts.Root locale="en-US" {...props}>
      {children}
    </parts.Root>
  ),
  trigger: (testId, parts) => (
    <parts.Control aria-label="Date">
      <parts.Input type="start" aria-label="Start" />
      <parts.Input type="end" aria-label="End" />
      <parts.Trigger data-testid={testId}>Open</parts.Trigger>
    </parts.Control>
  ),
  nested: false,
  focus: false,
})
