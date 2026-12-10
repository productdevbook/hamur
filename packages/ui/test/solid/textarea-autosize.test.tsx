import { afterEach, describe, it } from 'vitest'
import { TextareaAutosize } from '../../solid/textarea-autosize.tsx'
import { textareaAutosizeClassName } from '../../styles/textarea-autosize.ts'
import { cn } from '../../styles/utils.ts'
import {
  expectTextareaAutosize,
  label,
  maxRows,
  minRows,
  texts,
} from '../textarea-autosize-fixture.ts'
import { cleanup, render } from './render.tsx'

afterEach(cleanup)

const className = cn(textareaAutosizeClassName, 'mt-7')

describe('TextareaAutosize', () => {
  it.each(texts)('renders its classes and the text; $name', async ({ text, rows }) => {
    await render(() => (
      <TextareaAutosize
        class="mt-7"
        aria-label={label}
        minRows={minRows}
        maxRows={maxRows}
        defaultValue={text}
      />
    ))
    await expectTextareaAutosize(className, text, rows)
  })
})
