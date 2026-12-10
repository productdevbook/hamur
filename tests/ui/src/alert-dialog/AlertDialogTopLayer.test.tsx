import { AlertDialog } from '@base-ui/react/alert-dialog'
import { createRenderer } from '#test-utils'
import { topLayerConformanceTests } from '../top-layer/topLayerConformanceTests'

topLayerConformanceTests({
  render: createRenderer().render,
  parts: AlertDialog,
  name: 'AlertDialog',
  outsidePress: false,
})
