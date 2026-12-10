import { Popover } from '@base-ui/react/popover'
import { createRenderer } from '#test-utils'
import { topLayerConformanceTests } from '../top-layer/topLayerConformanceTests'

topLayerConformanceTests({
  render: createRenderer().render,
  parts: Popover,
  name: 'Popover',
  positioned: true,
  innerPositionerProps: { side: 'top', sideOffset: -30 },
})
