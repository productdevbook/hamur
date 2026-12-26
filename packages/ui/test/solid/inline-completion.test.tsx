import { afterEach } from 'vitest'
import { InlineCompletion } from '../../solid/inline-completion.tsx'
import { inlineCompletionClassName } from '../../styles/inline-completion.ts'
import { cleanup } from './render.tsx'
import { itRendersParts } from './parts.tsx'

afterEach(cleanup)

itRendersParts([
  {
    name: 'InlineCompletion',
    Component: InlineCompletion,
    slot: 'inline-completion',
    tag: 'div',
    className: inlineCompletionClassName,
  },
])
