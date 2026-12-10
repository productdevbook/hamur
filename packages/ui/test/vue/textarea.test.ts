import { h } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { textareaClassName } from '../../styles/textarea.ts'
import { Textarea } from '../../vue/textarea'
import { unmountAll } from './mount.ts'
import { itRendersParts, render, slot } from './parts.ts'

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

  it('passes native attributes to the <textarea>', async () => {
    await render(() => h(Textarea, { placeholder: 'Message', rows: 3, disabled: true }))
    const textarea = slot('textarea') as HTMLTextAreaElement
    expect(textarea.placeholder).toBe('Message')
    expect(textarea.rows).toBe(3)
    expect(textarea.disabled).toBe(true)
  })
})
