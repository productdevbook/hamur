import { afterEach } from 'vitest'
import { ZoomableView } from '../../svelte/zoomable-view'
import { zoomableViewClassName } from '../../styles/zoomable-view.ts'
import { unmountAll } from './mount.ts'
import { itRendersParts } from './parts.ts'

afterEach(unmountAll)

itRendersParts([
  {
    name: 'ZoomableView',
    Component: ZoomableView,
    slot: 'zoomable-view',
    tag: 'div',
    className: zoomableViewClassName,
  },
])
