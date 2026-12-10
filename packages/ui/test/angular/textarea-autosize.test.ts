import '@angular/compiler'
import { Component } from '@angular/core'
import { afterEach, describe, it } from 'vitest'
import { TextareaAutosize } from '../../angular/textarea-autosize/textarea-autosize.ts'
import { textareaAutosizeClassName } from '../../styles/textarea-autosize.ts'
import { cn } from '../../styles/utils.ts'
import {
  expectTextareaAutosize,
  label,
  maxRows,
  minRows,
  texts,
} from '../textarea-autosize-fixture.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

const className = cn(textareaAutosizeClassName, 'mt-7')

let currentText = ''

@Component({
  imports: [TextareaAutosize],
  template: `
    <textarea
      uiTextareaAutosize
      [attr.aria-label]="label"
      [minRows]="minRows"
      [maxRows]="maxRows"
      [defaultValue]="text"
      [class]="'mt-7'"
    ></textarea>
  `,
})
class Example {
  readonly label = label
  readonly minRows = minRows
  readonly maxRows = maxRows
  readonly text = currentText
}

describe('TextareaAutosize', () => {
  it.each(texts)('renders its classes and the text; $name', async ({ text, rows }) => {
    currentText = text
    await render(Example)
    await flush()
    await expectTextareaAutosize(className, text, rows)
  })
})
