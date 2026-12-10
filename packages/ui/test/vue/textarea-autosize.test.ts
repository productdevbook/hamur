import { h } from 'vue'
import { afterEach, describe, it } from 'vitest'
import { textareaAutosizeClassName } from '../../styles/textarea-autosize.ts'
import { cn } from '../../styles/utils.ts'
import { TextareaAutosize } from '../../vue/textarea-autosize'
import {
  expectTextareaAutosize,
  label,
  maxRows,
  minRows,
  texts,
} from '../textarea-autosize-fixture.ts'
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

afterEach(unmountAll)

const className = cn(textareaAutosizeClassName, 'mt-7')

describe('TextareaAutosize', () => {
  it.each(texts)('renders its classes and the text; $name', async ({ text, rows }) => {
    await render(() =>
      h(TextareaAutosize, {
        class: 'mt-7',
        'aria-label': label,
        minRows,
        maxRows,
        defaultValue: text,
      }),
    )
    await expectTextareaAutosize(className, text, rows)
  })
})
