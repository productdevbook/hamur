import { Drawer } from '@base-ui/react/drawer'
import { createRenderer } from '#test-utils'
import { topLayerConformanceTests } from '../top-layer/topLayerConformanceTests'

topLayerConformanceTests({
  render: createRenderer().render,
  parts: Drawer,
  name: 'Drawer',
  viewport: true,
  initialFocus: false,
})
