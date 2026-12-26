import { afterEach } from 'vitest'
import { Log } from '../../solid/log.tsx'
import { logClassName } from '../../styles/log.ts'
import { cleanup } from './render.tsx'
import { itRendersParts } from './parts.tsx'

afterEach(cleanup)

itRendersParts([
  {
    name: 'Log',
    Component: Log,
    slot: 'log',
    tag: 'div',
    className: logClassName,
  },
])
