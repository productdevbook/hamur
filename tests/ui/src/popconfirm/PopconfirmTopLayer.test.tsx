import { Popconfirm } from '@base-ui/react/popconfirm'
import { createRenderer } from '#test-utils'
import { topLayerConformanceTests } from '../top-layer/topLayerConformanceTests'

topLayerConformanceTests({
  render: createRenderer().render,
  parts: {
    ...Popconfirm,
    Popup: (props: Record<string, any>) => (
      <Popconfirm.Popup aria-label="Confirmation" {...props} />
    ),
  },
  name: 'Popconfirm',
  positioned: true,
  close: (testId, parts) => <parts.Cancel data-testid={testId}>Close</parts.Cancel>,
  closeReason: 'cancel-press',
  nested: false,
  focus: false,
})
