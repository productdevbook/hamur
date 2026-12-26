import { afterEach } from 'vitest'
import { Log } from '../../svelte/log'
import { logClassName } from '../../styles/log.ts'
import { unmountAll } from './mount.ts'
import { itRendersParts } from './parts.ts'

afterEach(unmountAll)

itRendersParts([
  {
    name: 'Log',
    Component: Log,
    slot: 'log',
    tag: 'div',
    className: logClassName,
  },
])
