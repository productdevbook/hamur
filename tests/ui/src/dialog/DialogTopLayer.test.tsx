import { Dialog } from '@base-ui/react/dialog'
import { createRenderer } from '#test-utils'
import { topLayerConformanceTests } from '../top-layer/topLayerConformanceTests'

topLayerConformanceTests({ render: createRenderer().render, parts: Dialog, name: 'Dialog' })
