import { afterEach, describe } from 'vitest'
import { textareaClassName } from '../../styles/textarea.ts'
import { Textarea } from '../../svelte/textarea'
import { unmountAll } from './mount.ts'
import { itRendersParts } from './parts.ts'

afterEach(unmountAll)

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
