import { afterEach } from 'vitest'
import { InlineCompletion } from '../../svelte/inline-completion'
import { inlineCompletionClassName } from '../../styles/inline-completion.ts'
import { unmountAll } from './mount.ts'
import { itRendersParts } from './parts.ts'

afterEach(unmountAll)

itRendersParts([
  {
    name: 'InlineCompletion',
    Component: InlineCompletion,
    slot: 'inline-completion',
    tag: 'div',
    className: inlineCompletionClassName,
  },
])
