import { afterEach, describe } from 'vitest'
import { Textarea } from '../../react/textarea.tsx'
import { textareaClassName } from '../../styles/textarea.ts'
import { itRendersParts } from './parts.tsx'
import { cleanup } from './render.tsx'

afterEach(cleanup)

describe('Textarea', () => {
  itRendersParts([
    {
      name: 'Textarea',
      Component: Textarea,
      slot: 'textarea',
      tag: 'textarea',
      className: textareaClassName,
    },
  ])
})
