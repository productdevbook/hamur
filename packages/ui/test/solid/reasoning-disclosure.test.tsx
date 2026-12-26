import { afterEach } from 'vitest'
import { ReasoningDisclosure } from '../../solid/reasoning-disclosure.tsx'
import { reasoningDisclosureClassName } from '../../styles/reasoning-disclosure.ts'
import { cleanup } from './render.tsx'
import { itRendersParts } from './parts.tsx'

afterEach(cleanup)

itRendersParts([
  {
    name: 'ReasoningDisclosure',
    Component: ReasoningDisclosure,
    slot: 'reasoning-disclosure',
    tag: 'div',
    className: reasoningDisclosureClassName,
  },
])
