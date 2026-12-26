import { afterEach } from 'vitest'
import { ZoomableView } from '../../angular/zoomable-view/zoomable-view.ts'
import { zoomableViewClassName } from '../../styles/zoomable-view.ts'
import { unmountAll } from './render.ts'
import { itRendersParts } from './parts.ts'

afterEach(unmountAll)

itRendersParts([
  {
    name: 'ZoomableView',
    imports: [ZoomableView],
    template: `<div uiZoomableView class="mt-7"></div>`,
    slot: 'zoomable-view',
    tag: 'div',
    className: zoomableViewClassName,
  },
])
