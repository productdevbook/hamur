import { afterEach } from 'vitest'
import { Log } from '../../angular/log/log.ts'
import { logClassName } from '../../styles/log.ts'
import { unmountAll } from './render.ts'
import { itRendersParts } from './parts.ts'

afterEach(unmountAll)

itRendersParts([
  {
    name: 'Log',
    imports: [Log],
    template: `<div uiLog class="mt-7"></div>`,
    slot: 'log',
    tag: 'div',
    className: logClassName,
  },
])
