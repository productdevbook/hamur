import { afterEach } from 'vitest'
import { ReasoningDisclosure } from '../../angular/reasoning-disclosure/reasoning-disclosure.ts'
import { reasoningDisclosureClassName } from '../../styles/reasoning-disclosure.ts'
import { unmountAll } from './render.ts'
import { itRendersParts } from './parts.ts'

afterEach(unmountAll)

itRendersParts([
  {
    name: 'ReasoningDisclosure',
    imports: [ReasoningDisclosure],
    template: `<div uiReasoningDisclosure class="mt-7"></div>`,
    slot: 'reasoning-disclosure',
    tag: 'div',
    className: reasoningDisclosureClassName,
  },
])
