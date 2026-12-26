import { afterEach } from 'vitest'
import { ReasoningDisclosure } from '../../svelte/reasoning-disclosure'
import { reasoningDisclosureClassName } from '../../styles/reasoning-disclosure.ts'
import { unmountAll } from './mount.ts'
import { itRendersParts } from './parts.ts'

afterEach(unmountAll)

itRendersParts([
  {
    name: 'ReasoningDisclosure',
    Component: ReasoningDisclosure,
    slot: 'reasoning-disclosure',
    tag: 'div',
    className: reasoningDisclosureClassName,
  },
])
