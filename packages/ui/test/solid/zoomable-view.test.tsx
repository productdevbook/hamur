import { afterEach } from 'vitest'
import { ZoomableView } from '../../solid/zoomable-view.tsx'
import { zoomableViewClassName } from '../../styles/zoomable-view.ts'
import { cleanup } from './render.tsx'
import { itRendersParts } from './parts.tsx'

afterEach(cleanup)

itRendersParts([
  {
    name: 'ZoomableView',
    Component: ZoomableView,
    slot: 'zoomable-view',
    tag: 'div',
    className: zoomableViewClassName,
  },
])
