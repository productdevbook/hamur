import { Component, viewChild } from '@angular/core'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { TextareaAutosize } from '../src/textarea-autosize'
import { act, isJSDOM, render, screen } from './helpers'

const ROW = 24
const EXTRA = 18
const SCRIPTED_VALUE = 'line 1\nline 2\nline 3\nline 4'

const nativeSupported =
  typeof CSS !== 'undefined' &&
  typeof CSS.supports === 'function' &&
  CSS.supports('field-sizing', 'content')

function stubMeasuredPath() {
  const supports = CSS.supports.bind(CSS)
  const spy = vi
    .spyOn(CSS, 'supports')
    .mockImplementation((...args: any[]) =>
      args.join(' ').includes('field-sizing') ? false : (supports as any)(...args),
    )
  onTestFinished(() => spy.mockRestore())
}

async function frames(count: number) {
  for (let index = 0; index < count; index += 1) {
    await act(
      () =>
        new Promise((resolve) => {
          requestAnimationFrame(resolve)
        }),
    )
  }
}

@Component({
  imports: [TextareaAutosize],
  template: `
    <style>
      .ta-column {
        width: 300px;
      }
      .ta-textarea {
        display: block;
        box-sizing: border-box;
        width: 100%;
        margin: 0;
        padding: 8px;
        border: 1px solid rgb(0, 0, 0);
        font: 16px / 24px monospace;
        letter-spacing: 0;
        resize: none;
      }
    </style>
    <button type="button" data-testid="write" (click)="write()">Write</button>
    <div class="ta-column">
      <textarea
        hamurTextareaAutosize
        #autosize="hamurTextareaAutosize"
        data-testid="textarea"
        className="ta-textarea"
        name="message"
        [minRows]="2"
        [maxRows]="4"
        placeholder="Write a message"
      ></textarea>
    </div>
  `,
})
class Scripted {
  readonly autosize = viewChild.required<TextareaAutosize>('autosize')

  write() {
    textarea().value = SCRIPTED_VALUE
  }
}

const textarea = () => screen.getByTestId('textarea') as HTMLTextAreaElement
const height = (element: HTMLElement) => element.getBoundingClientRect().height

describe('TextareaAutosize exportAs', () => {
  it('exposes updateHeight() on the hamurTextareaAutosize reference', async () => {
    const { component } = await render(Scripted)

    expect(textarea().getAttribute('rows')).toBe('2')
    expect(typeof component.autosize().updateHeight).toBe('function')
  })
})

describe.skipIf(isJSDOM)('TextareaAutosize updateHeight()', () => {
  it('keeps the height after a scripted write until updateHeight()', async () => {
    stubMeasuredPath()
    const { component, user } = await render(Scripted)
    await frames(2)
    await user.click(screen.getByTestId('write'))
    await frames(2)
    expect(textarea().value).toBe(SCRIPTED_VALUE)
    expect(height(textarea())).toBe(2 * ROW + EXTRA)

    await act(() => component.autosize().updateHeight())

    expect(height(textarea())).toBe(4 * ROW + EXTRA)
  })

  it.skipIf(!nativeSupported)('writes nothing on updateHeight() in the native path', async () => {
    const { component, user } = await render(Scripted)
    await frames(2)
    await user.click(screen.getByTestId('write'))
    const style = textarea().getAttribute('style')

    await act(() => component.autosize().updateHeight())

    expect(textarea().getAttribute('style')).toBe(style)
  })
})
