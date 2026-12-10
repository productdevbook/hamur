import { afterEach, describe, it } from 'vitest'
import { textareaAutosizeClassName } from '../../styles/textarea-autosize.ts'
import { cn } from '../../styles/utils.ts'
import {
  expectTextareaAutosize,
  label,
  maxRows,
  minRows,
  texts,
} from '../textarea-autosize-fixture.ts'
import TextareaAutosizeFixture from './fixtures/TextareaAutosizeFixture.svelte'
import { mount, unmountAll } from './mount.ts'

afterEach(unmountAll)

const className = cn(textareaAutosizeClassName, 'mt-7')

describe('TextareaAutosize', () => {
  it.each(texts)('renders its classes and the text; $name', async ({ text, rows }) => {
    await mount(TextareaAutosizeFixture, { label, minRows, maxRows, defaultValue: text })
    await expectTextareaAutosize(className, text, rows)
  })
})
