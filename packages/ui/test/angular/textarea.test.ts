import { afterEach, describe } from 'vitest'
import { Textarea } from '../../angular/textarea/textarea.ts'
import { textareaClassName } from '../../styles/textarea.ts'
import { itRendersParts } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

describe('Textarea', () => {
  itRendersParts([
    {
      name: 'Textarea',
      imports: [Textarea],
      template: `<textarea uiTextarea class="mt-7"></textarea>`,
      slot: 'textarea',
      tag: 'textarea',
      className: textareaClassName,
    },
  ])
})
