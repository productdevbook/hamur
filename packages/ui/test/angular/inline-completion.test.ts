import { afterEach } from 'vitest'
import { InlineCompletion } from '../../angular/inline-completion/inline-completion.ts'
import { inlineCompletionClassName } from '../../styles/inline-completion.ts'
import { unmountAll } from './render.ts'
import { itRendersParts } from './parts.ts'

afterEach(unmountAll)

itRendersParts([
  {
    name: 'InlineCompletion',
    imports: [InlineCompletion],
    template: `<div uiInlineCompletion class="mt-7"></div>`,
    slot: 'inline-completion',
    tag: 'div',
    className: inlineCompletionClassName,
  },
])
