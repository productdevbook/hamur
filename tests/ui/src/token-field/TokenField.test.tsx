import * as React from 'react'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { act, screen, waitFor } from '@mui/internal-test-utils'
import { createRenderer, isJSDOM } from '#test-utils'
import { afterReset, cancelledReset } from '../neutral/formReset'
import {
  Basic,
  CLIPBOARD,
  Controlled,
  Data,
  InField,
  InForm,
  People,
  Server,
  ann,
  announced,
  beforeInput,
  ben,
  button,
  caret,
  clipboard,
  compose,
  compositionEnd,
  compositionStart,
  drag,
  enter,
  erase,
  focus,
  hidden,
  highlighted,
  input,
  isOpen,
  item,
  lastReason,
  lastValue,
  options,
  ported,
  press,
  redo,
  renderedAttributeNames,
  settle,
  shown,
  stubDropPosition,
  text,
  tokenAnnounced,
  tokens,
  type,
  undo,
  wait,
} from './fixtures'

const aliceToken = { type: 'token', text: 'Alice', value: { id: 'alice', label: 'Alice' } }

const tokenizeTags = (given: string) =>
  /(^|\s)#\w+$/.test(given)
    ? [
        text(given.slice(0, given.lastIndexOf('#'))),
        { type: 'token' as const, text: given.slice(given.lastIndexOf('#')), kind: 'tag' },
      ]
    : null

const formValue = () => new FormData(screen.getByTestId('form') as HTMLFormElement).get('message')

/** The browser's own keyboard (the Chromium, Firefox and WebKit runs). */
async function keys(value: string) {
  const { userEvent } = await import('vitest/browser')
  await act(async () => {
    await userEvent.keyboard(value)
  })
  await settle()
}

const isChromium = () => /Chrome/.test(navigator.userAgent)
const wordModifier = () => (/Mac/i.test(navigator.platform) ? 'Alt' : 'Control')

describe.skipIf(!ported)('<TokenField />', () => {
  const { render, renderToString } = createRenderer()

  describe('ARIA', () => {
    it('is a textbox without items, with the placeholder', async () => {
      await render(<Basic rootProps={{ placeholder: 'Write' }} />)
      const field = input()
      expect(field).toHaveAttribute('role', 'textbox')
      expect(field).toHaveAttribute('aria-placeholder', 'Write')
      expect(field).toHaveAttribute('data-placeholder', 'Write')
      expect(field).toHaveAttribute('data-empty')
      expect(field).not.toHaveAttribute('aria-multiline')
      expect(field).not.toHaveAttribute('aria-haspopup')
      expect(field).not.toHaveAttribute('aria-autocomplete')
    })

    it('says it takes lines when multiline', async () => {
      await render(<Basic rootProps={{ multiline: true }} />)
      expect(input()).toHaveAttribute('aria-multiline', 'true')
      expect(input()).toHaveAttribute('data-multiline')
    })

    it('is a combobox on one line with items, naming the list and the highlight while open', async () => {
      await render(<People />)
      expect(input()).toHaveAttribute('role', 'combobox')
      expect(input()).toHaveAttribute('aria-expanded', 'false')
      expect(input()).toHaveAttribute('aria-autocomplete', 'list')
      expect(input()).not.toHaveAttribute('aria-controls')
      await focus()
      await type('@al')
      expect(input()).toHaveAttribute('aria-expanded', 'true')
      expect(input().getAttribute('aria-controls')).toBe(screen.getByRole('listbox').id)
      expect(input().getAttribute('aria-activedescendant')).toBe(item('alice').id)
    })

    it('stays a textbox with items when multiline', async () => {
      await render(<People rootProps={{ multiline: true }} />)
      expect(input()).toHaveAttribute('role', 'textbox')
      expect(input()).toHaveAttribute('aria-autocomplete', 'list')
      expect(input()).toHaveAttribute('aria-haspopup', 'listbox')
      expect(input()).not.toHaveAttribute('aria-expanded')
    })

    it('stops being editable while read-only, and stays a tab stop', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ readOnly: true, defaultValue: [ann], onValueChange }} />)
      expect(input()).toHaveAttribute('contenteditable', 'false')
      expect(input()).toHaveAttribute('aria-readonly', 'true')
      expect(input()).toHaveAttribute('tabindex', '0')
      await caret(1)
      await type('x')
      await erase()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(shown()).toBe('Ann')
    })

    it('leaves the tab order while disabled', async () => {
      await render(<Basic rootProps={{ disabled: true }} />)
      expect(input()).toHaveAttribute('aria-disabled', 'true')
      expect(input()).toHaveAttribute('data-disabled')
      expect(input()).toHaveAttribute('contenteditable', 'false')
      expect(input()).not.toHaveAttribute('tabindex')
    })

    it('takes no edit while the Input itself is disabled', async () => {
      const onValueChange = vi.fn()
      await render(
        <People
          rootProps={{ defaultValue: [text('@a')], onValueChange }}
          inputProps={{ disabled: true }}
        />,
      )
      expect(input()).toHaveAttribute('aria-disabled', 'true')
      expect(input()).toHaveAttribute('contenteditable', 'false')
      expect(input()).not.toHaveAttribute('tabindex')
      await caret(2)
      await clipboard('paste', new Data({ 'text/plain': 'l' }))
      await beforeInput('historyUndo')
      expect(shown()).toBe('@a')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('takes its name from Field.Label', async () => {
      await render(<InField />)
      expect(screen.getByRole('textbox', { name: 'Message' })).toBe(input())
    })

    it('warns about a field without a name', async () => {
      await expect(async () => {
        await render(<Basic noLabel />)
        await wait(20)
      }).toWarnDev('Base UI: TokenField.Input has no accessible name')
    })

    it('reports a Root without an Input', async () => {
      await expect(async () => {
        await render(<Basic noInput />)
      }).toErrorDev('Base UI: TokenField.Root has no TokenField.Input')
    })
  })

  describe('tokens', () => {
    it('renders each as an uneditable element that is not a tab stop', async () => {
      await render(
        <Basic
          rootProps={{
            defaultValue: [text('Hi '), ann],
            getTokenProps: (token: any) => ({ className: 'tag', 'data-person': token.value }),
          }}
        />,
      )
      const [token] = tokens()
      expect(token.textContent).toBe('Ann')
      expect(token).toHaveAttribute('contenteditable', 'false')
      expect(token).toHaveAttribute('data-kind', 'person')
      expect(token).toHaveAttribute('data-person', 'ann')
      expect(token).toHaveClass('tag')
      expect(token).not.toHaveAttribute('tabindex')
      expect(token).not.toHaveAttribute('role')
    })

    it('marks the ones inside the selection', async () => {
      await render(<Basic rootProps={{ defaultValue: [ann, ben] }} />)
      await caret(0, 1)
      expect(tokens()[0]).toHaveAttribute('data-selected')
      expect(tokens()[1]).not.toHaveAttribute('data-selected')
      await caret(2)
      expect(tokens()[0]).not.toHaveAttribute('data-selected')
    })

    it('says the token the caret moves beside, only after a key or a press', async () => {
      await render(<Basic rootProps={{ defaultValue: [text('a '), ann, text(' b')] }} />)
      await caret(2)
      expect(tokenAnnounced()).toBe('')
      await press('ArrowRight')
      await caret(3)
      await waitFor(() => {
        expect(tokenAnnounced()).toBe('Ann, token')
      })
    })

    it.each([
      { name: 'Backspace', at: 1, erased: 'Backspace' as const },
      { name: 'Delete', at: 0, erased: 'Delete' as const },
    ])('removes a whole token with one $name and says so', async ({ at, erased }) => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ defaultValue: [ann, text('x')], onValueChange }} />)
      await caret(at)
      await erase(erased)
      expect(lastValue(onValueChange)).toEqual([text('x')])
      expect(lastReason(onValueChange)).toBe('input-change')
      expect(tokens()).toHaveLength(0)
      expect(announced()).toBe('Ann removed')
    })

    it('removes a selection that holds a token', async () => {
      const onValueChange = vi.fn()
      await render(
        <Basic rootProps={{ defaultValue: [text('ab'), ann, text('cd')], onValueChange }} />,
      )
      await caret(1, 4)
      await erase()
      expect(lastValue(onValueChange)).toEqual([text('ad')])
    })

    it('types between two tokens and keeps their elements', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ defaultValue: [ann, ben], onValueChange }} />)
      const before = tokens()
      await caret(1)
      await type('and')
      expect(lastValue(onValueChange)).toEqual([ann, text('and'), ben])
      expect(tokens()[0]).toBe(before[0])
      expect(tokens()[1]).toBe(before[1])
    })

    it('makes a token of the text before a typed space, undone on its own', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ tokenize: tokenizeTags, onValueChange }} />)
      await focus()
      await type('a #tag ')
      expect(lastValue(onValueChange)).toEqual([
        text('a '),
        { type: 'token', text: '#tag', kind: 'tag' },
        text(' '),
      ])
      await undo()
      expect(lastValue(onValueChange)).toEqual([text('a #tag ')])
      expect(tokens()).toHaveLength(0)
    })
  })

  describe('value', () => {
    it('reports typed text with the reason and drops data-empty', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ onValueChange }} />)
      await focus()
      await type('hi')
      expect(lastValue(onValueChange)).toEqual([text('hi')])
      expect(lastReason(onValueChange)).toBe('input-change')
      expect(input()).not.toHaveAttribute('data-empty')
    })

    it('keeps the content when a change is canceled', async () => {
      await render(
        <Basic
          rootProps={{
            defaultValue: [text('a')],
            onValueChange: (_: unknown, d: any) => d.cancel(),
          }}
        />,
      )
      await caret(1)
      await type('b')
      expect(shown()).toBe('a')
    })

    it('follows a controlled value that accepts the changes', async () => {
      await render(<Controlled initial={[ann]} />)
      const [token] = tokens()
      await caret(1)
      await type('ok')
      await wait(60)
      expect(shown()).toBe('Annok')
      expect(tokens()[0]).toBe(token)
      expect(screen.getByTestId('value').textContent).toBe(JSON.stringify([ann, text('ok')]))
    })

    it('takes back what a controlled value does not accept', async () => {
      const onValueChange = vi.fn()
      await render(
        <Controlled initial={[text('a')]} accept={false} rootProps={{ onValueChange }} />,
      )
      await caret(1)
      await type('b')
      expect(lastValue(onValueChange)).toEqual([text('ab')])
      await wait(60)
      expect(shown()).toBe('a')
    })

    it('shows a value the app replaces and forgets the history', async () => {
      await render(<Controlled initial={[text('a')]} />)
      await caret(1)
      await type('b')
      await act(async () => button('Replace').click())
      await settle()
      expect(shown()).toBe('new Ben')
      await focus()
      await undo()
      expect(shown()).toBe('new Ben')
    })

    it('undoes and redoes typing and a removed token with the keys and historyUndo', async () => {
      await render(<Basic rootProps={{ defaultValue: [ann] }} />)
      await caret(1)
      await erase()
      expect(shown()).toBe('')
      await undo()
      expect(shown()).toBe('Ann')
      await redo()
      expect(shown()).toBe('')
      expect(await beforeInput('historyUndo')).toBe(false)
      expect(shown()).toBe('Ann')
      await beforeInput('historyRedo')
      expect(shown()).toBe('')
    })
  })

  describe('Enter', () => {
    it('breaks the line when multiline', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ multiline: true, onValueChange }} />)
      await focus()
      await type('a\nb')
      expect(lastValue(onValueChange)).toEqual([text('a\nb')])
    })

    it('submits with onSubmit, and Shift+Enter breaks the line', async () => {
      const onSubmit = vi.fn()
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ multiline: true, onSubmit, onValueChange }} />)
      await focus()
      await type('a')
      await enter()
      expect(onSubmit.mock.calls.map((call) => call[0])).toEqual([[text('a')]])
      expect(lastValue(onValueChange)).toEqual([text('a')])
      await enter({ shiftKey: true })
      expect(onSubmit).toHaveBeenCalledTimes(1)
      expect(lastValue(onValueChange)).toEqual([text('a\n')])
    })

    it('presses the submit button of the form on one line', async () => {
      const onSubmit = vi.fn((event: any) => event.preventDefault())
      const onValueChange = vi.fn()
      await render(<InForm onSubmit={onSubmit} rootProps={{ onValueChange }} />)
      await focus()
      await type('a')
      await enter()
      expect(onSubmit).toHaveBeenCalledTimes(1)
      expect(lastValue(onValueChange)).toEqual([text('a')])
    })
  })

  describe('clipboard and drag', () => {
    it('copies plain text beside the segments and pastes the tokens back', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ defaultValue: [text('a '), ann], onValueChange }} />)
      const data = new Data()
      await caret(0, 3)
      await clipboard('copy', data)
      expect(data.getData('text/plain')).toBe('a Ann')
      await caret(0)
      await clipboard('paste', data)
      expect(lastValue(onValueChange)).toEqual([text('a '), ann, text('a '), ann])
      expect(lastReason(onValueChange)).toBe('input-paste')
    })

    it('cuts a selection', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ defaultValue: [text('a '), ann], onValueChange }} />)
      const data = new Data()
      await caret(2, 3)
      await clipboard('cut', data)
      expect(data.getData('text/plain')).toBe('Ann')
      expect(lastValue(onValueChange)).toEqual([text('a ')])
    })

    it.each([
      { name: 'folds lines to spaces on one line', multiline: false, result: '<b>x</b> y' },
      { name: 'keeps lines when multiline', multiline: true, result: '<b>x</b>\ny' },
    ])('pastes markup as text and $name', async ({ multiline, result }) => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ multiline, onValueChange }} />)
      await focus()
      await clipboard('paste', new Data({ 'text/plain': '<b>x</b>\ny' }))
      expect(lastValue(onValueChange)).toEqual([text(result)])
      expect(input().querySelector('b')).toBe(null)
    })

    it('pastes the plain text when the segments are not valid', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ onValueChange }} />)
      await focus()
      await clipboard('paste', new Data({ 'text/plain': 'safe', [CLIPBOARD]: '[{"type":"x"}]' }))
      expect(lastValue(onValueChange)).toEqual([text('safe')])
    })

    it('runs tokenize on pasted plain text', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ tokenize: tokenizeTags, onValueChange }} />)
      await focus()
      await clipboard('paste', new Data({ 'text/plain': 'a #b' }))
      expect(lastValue(onValueChange)).toEqual([
        text('a '),
        { type: 'token', text: '#b', kind: 'tag' },
      ])
    })

    it('copies but never cuts or pastes while read-only', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ readOnly: true, defaultValue: [ann], onValueChange }} />)
      const data = new Data({ 'text/plain': 'x' })
      await caret(0, 1)
      await clipboard('paste', data)
      await clipboard('cut', data)
      expect(data.getData('text/plain')).toBe('Ann')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('moves a dragged selection in one undo step', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ defaultValue: [ann, text(' ab')], onValueChange }} />)
      const data = new Data()
      await caret(0, 1)
      await drag('dragstart', data)
      stubDropPosition(4)
      await drag('drop', data)
      await drag('dragend', data)
      expect(lastValue(onValueChange)).toEqual([text(' ab'), ann])
      await undo()
      expect(lastValue(onValueChange)).toEqual([ann, text(' ab')])
    })

    it('takes no dropped file', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ onValueChange }} />)
      stubDropPosition(0)
      const data = new Data({ 'text/plain': 'x' })
      data.files = [{}]
      const event = await drag('drop', data)
      expect(event.defaultPrevented).toBe(true)
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('suggestions', () => {
    it('opens at the trigger, filters and highlights the first item', async () => {
      await render(<People />)
      await focus()
      await type('Hi @')
      expect(isOpen()).toBe(true)
      expect(input()).toHaveAttribute('data-trigger', '@')
      await type('al')
      expect(options()).toEqual(['Alice', 'Alan'])
      expect(highlighted()).toEqual(['Alice'])
      await waitFor(() => {
        expect(announced()).toBe('2 suggestions')
      })
    })

    it('does not open inside a word', async () => {
      await render(<People />)
      await focus()
      await type('a@al')
      expect(isOpen()).toBe(false)
    })

    it('inserts the highlighted item as a token on Enter and says so', async () => {
      const onValueChange = vi.fn()
      const onItemInsert = vi.fn()
      await render(<People rootProps={{ onValueChange, onItemInsert }} />)
      await focus()
      await type('Hi @al')
      await press('ArrowDown')
      expect(highlighted()).toEqual(['Alan'])
      await press('ArrowUp')
      expect(await press('Enter')).toBe(false)
      expect(lastValue(onValueChange)).toEqual([text('Hi '), aliceToken, text(' ')])
      expect(lastReason(onValueChange)).toBe('item-press')
      expect(onItemInsert.mock.calls[0][1]).toMatchObject({ trigger: '@', start: 3, end: 6 })
      expect(isOpen()).toBe(false)
      expect(announced()).toBe('Alice inserted')
      await undo()
      expect(lastValue(onValueChange)).toEqual([text('Hi @al')])
    })

    it('inserts on a press and keeps focus in the field', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<People rootProps={{ onValueChange }} />)
      await focus()
      await type('@al')
      await user.click(item('alan'))
      await settle()
      expect(tokens().map((token) => token.textContent)).toEqual(['Alan'])
      expect(document.activeElement).toBe(input())
    })

    it('uses itemToToken and insertSuffix', async () => {
      const onValueChange = vi.fn()
      await render(
        <People
          rootProps={{
            insertSuffix: '',
            itemToToken: (person: any, trigger: string) => ({
              text: `${trigger}${person.id}`,
              kind: 'person',
            }),
            onValueChange,
          }}
        />,
      )
      await focus()
      await type('@bo')
      await press('Enter')
      expect(lastValue(onValueChange)).toEqual([{ type: 'token', text: '@bob', kind: 'person' }])
    })

    it('inserts nothing when onItemInsert cancels', async () => {
      await render(<People rootProps={{ onItemInsert: (_: unknown, d: any) => d.cancel() }} />)
      await focus()
      await type('@al')
      await press('Enter')
      expect(shown()).toBe('@al')
      expect(tokens()).toHaveLength(0)
      expect(isOpen()).toBe(false)
    })

    it('stays closed after a paste, until the text is typed on', async () => {
      await render(<People />)
      await focus()
      await clipboard('paste', new Data({ 'text/plain': '@a' }))
      expect(shown()).toBe('@a')
      expect(isOpen()).toBe(false)
      await type('l')
      expect(isOpen()).toBe(true)
    })

    it('closes on Escape and keeps that query closed', async () => {
      await render(<People />)
      await focus()
      await type('@a')
      expect(isOpen()).toBe(true)
      await press('Escape')
      expect(isOpen()).toBe(false)
      await type('l')
      expect(isOpen()).toBe(false)
      await type(' @')
      expect(isOpen()).toBe(true)
    })

    it('never inserts on Tab and does not prevent it', async () => {
      await render(<People />)
      await focus()
      await type('@al')
      expect(await press('Tab')).toBe(true)
      expect(shown()).toBe('@al')
      expect(tokens()).toHaveLength(0)
    })

    it('takes the run of text as the query without a trigger', async () => {
      await render(<People rootProps={{ trigger: null }} />)
      await focus()
      await type('da')
      expect(isOpen()).toBe(true)
      expect(options()).toEqual(['Dave'])
    })

    it('stays closed without items', async () => {
      const onQueryChange = vi.fn()
      await render(<Basic rootProps={{ onQueryChange }} />)
      await focus()
      await type('@al')
      expect(isOpen()).toBe(false)
      expect(onQueryChange).not.toHaveBeenCalled()
    })

    it('runs insertTrigger, insertToken, insertText, clear and close from actionsRef', async () => {
      const onValueChange = vi.fn()
      const actionsRef = React.createRef<any>()
      await render(<People rootProps={{ actionsRef, onValueChange }} />)
      await act(async () => actionsRef.current.insertText('hi '))
      await act(async () => actionsRef.current.insertToken({ text: 'Ann' }))
      await settle()
      expect(lastValue(onValueChange)).toEqual([text('hi '), { type: 'token', text: 'Ann' }])
      expect(lastReason(onValueChange)).toBe('imperative-action')
      await act(async () => actionsRef.current.insertText('go'))
      await act(async () => actionsRef.current.insertTrigger())
      await settle()
      expect(shown()).toBe('hi Anngo @')
      expect(isOpen()).toBe(true)
      await act(async () => actionsRef.current.close())
      await settle()
      expect(isOpen()).toBe(false)
      await act(async () => actionsRef.current.clear())
      await settle()
      expect(lastValue(onValueChange)).toEqual([])
    })
  })

  describe('composition', () => {
    it('leaves the text nodes alone until the composition ends', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ defaultValue: [ann], onValueChange }} />)
      await caret(1)
      await compositionStart()
      const node = document.getSelection()!.focusNode
      await compose('に')
      expect(lastValue(onValueChange)).toEqual([ann, text('に')])
      expect(node!.textContent).toContain('に')
      expect(document.getSelection()!.focusNode).toBe(node)
      await compositionEnd('に')
      expect(shown()).toBe('Annに')
    })

    it('handles no key while composing', async () => {
      await render(<People />)
      await focus()
      await type('@al')
      await compositionStart()
      await press('Enter', { isComposing: true, keyCode: 229 })
      await press('Escape', { isComposing: true, keyCode: 229 })
      expect(tokens()).toHaveLength(0)
      expect(isOpen()).toBe(true)
      await compositionEnd('')
    })
  })

  describe('form', () => {
    it('submits the plain text, lines kept', async () => {
      await render(<InForm rootProps={{ multiline: true, defaultValue: [text('a\n'), ann] }} />)
      expect(formValue()).toBe('a\nAnn')
    })

    it('submits what getFormValue returns, and nothing when empty', async () => {
      await render(
        <InForm
          rootProps={{
            defaultValue: [ann],
            getFormValue: (value: any[]) => value.map((part) => part.value ?? part.text).join(),
          }}
        />,
      )
      expect(formValue()).toBe('ann')
      await caret(1)
      await erase()
      expect(formValue()).toBe('')
    })

    it('blocks a required empty field and points the validation at the Input', async () => {
      await render(<InForm rootProps={{ required: true }} />)
      const form = screen.getByTestId('form') as HTMLFormElement
      expect(form.checkValidity()).toBe(false)
      await act(async () => hidden().focus())
      expect(document.activeElement).toBe(input())
      await type('a')
      expect(form.checkValidity()).toBe(true)
    })

    it('goes back to the default value on reset', async () => {
      await render(<InForm rootProps={{ defaultValue: [ann] }} />)
      await caret(1)
      await type('x')
      await act(async () => button('Reset').click())
      await act(afterReset)
      await settle()
      expect(shown()).toBe('Ann')
      expect(formValue()).toBe('Ann')
    })

    it('forgets the history on a reset that changes nothing', async () => {
      await render(<InForm />)
      await focus()
      await type('x')
      await erase()
      await act(async () => button('Reset').click())
      await act(afterReset)
      await settle()
      await focus()
      await undo()
      expect(shown()).toBe('')
    })

    it('keeps the value when the reset is canceled', async () => {
      await render(<InForm rootProps={{ defaultValue: [ann] }} />)
      await caret(1)
      await type('x')
      await act(async () => {
        await cancelledReset(() => button('Reset').click())
      })
      expect(shown()).toBe('Annx')
    })

    it('carries the state of its Field', async () => {
      await render(<InField />)
      expect(input()).not.toHaveAttribute('data-dirty')
      await focus()
      expect(input()).toHaveAttribute('data-focused')
      await type('a')
      expect(input()).toHaveAttribute('data-dirty')
      expect(input()).toHaveAttribute('data-filled')
      await act(async () => input().blur())
      await settle()
      expect(input()).toHaveAttribute('data-touched')
      expect(input()).not.toHaveAttribute('data-focused')
    })

    it('shows the Field error for a required empty field on submit', async () => {
      await render(<InField rootProps={{ required: true }} />)
      expect(screen.queryByTestId('error')).toBe(null)
      await act(async () => button('Send').click())
      await settle()
      expect(screen.queryByTestId('error')).not.toBe(null)
      expect(input()).toHaveAttribute('data-invalid')
    })
  })

  describe('server rendering', () => {
    it('renders the text and tokens escaped, not yet editable', async () => {
      const { container } = await renderToString(<Server />)
      const field = container.querySelector('[data-testid="input"]') as HTMLElement
      expect(field.textContent!.replace(/\u200b/g, '')).toBe('Ask Ann <b>now</b>')
      expect(field.querySelector('b')).toBe(null)
      expect(field.querySelector('[data-token]')!.textContent).toBe('Ann')
      expect(renderedAttributeNames(field)).not.toContain('contenteditable')
      expect(container.querySelector('textarea')!.value).toBe('Ask Ann <b>now</b>')

      const next = await renderToString(<InForm rootProps={{ defaultValue: [text('\n'), ann] }} />)
      expect(next.container.querySelector('textarea')!.value).toBe('\nAnn')
    })

    it('hydrates without a warning, keeps the token element and edits', async () => {
      const { container, hydrate } = await renderToString(<Server />)
      const token = container.querySelector('[data-token]')
      await act(async () => {
        await hydrate()
      })
      await settle()
      expect(tokens()).toEqual([token])
      expect(input()).toHaveAttribute('contenteditable')
      await caret(0)
      await type('> ')
      expect(shown()).toBe('> Ask Ann <b>now</b>')
      await act(async () => input().blur())
    })
  })

  describe.skipIf(isJSDOM)('the browser keyboard', () => {
    const open = async (rootProps: Record<string, any>, inputProps?: Record<string, any>) => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ onValueChange, ...rootProps }} inputProps={inputProps} />)
      await focus()
      await act(async () => {
        document.getSelection()!.selectAllChildren(input())
        document.getSelection()!.collapseToEnd()
      })
      await settle()
      return onValueChange
    }

    it('steps over adjacent tokens with one press each, to both ends', async () => {
      const onValueChange = await open({ defaultValue: [ann, ben] })
      await keys('{ArrowLeft}b')
      expect(lastValue(onValueChange)).toEqual([ann, text('b'), ben])
      await keys('{ArrowLeft}{ArrowLeft}a')
      expect(lastValue(onValueChange)).toEqual([text('a'), ann, text('b'), ben])
      await keys('{ArrowRight}{ArrowRight}{ArrowRight}c')
      expect(lastValue(onValueChange)).toEqual([text('a'), ann, text('b'), ben, text('c')])
    })

    it('extends a selection over a token with Shift and types over it', async () => {
      const onValueChange = await open({ defaultValue: [text('a'), ann] })
      await keys('{Shift>}{ArrowLeft}{/Shift}')
      expect(tokens()[0]).toHaveAttribute('data-selected')
      await keys('x')
      expect(lastValue(onValueChange)).toEqual([text('ax')])
    })

    it('deletes a token with one Backspace and one Delete', async () => {
      const onValueChange = await open({ defaultValue: [ann, ben] })
      await keys('{Backspace}')
      expect(lastValue(onValueChange)).toEqual([ann])
      await keys('{ArrowLeft}{Delete}')
      expect(lastValue(onValueChange)).toEqual([])
      expect(shown()).toBe('')
    })

    it('deletes a word at a time and stops at a token', async () => {
      const onValueChange = await open({ defaultValue: [ann, text(' one two')] })
      const modifier = wordModifier()
      await keys(`{${modifier}>}{Backspace}{/${modifier}}`)
      expect(lastValue(onValueChange)).toEqual([ann, text(' one ')])
      await keys(`{${modifier}>}{Backspace}{/${modifier}}`)
      expect(lastValue(onValueChange)).toEqual([ann, text(' ')])
      await keys(`{${modifier}>}{Backspace}{/${modifier}}`)
      expect(lastValue(onValueChange)).toEqual([ann])
      await keys(`{${modifier}>}{Backspace}{/${modifier}}`)
      expect(lastValue(onValueChange)).toEqual([])
    })

    it('selects all and deletes', async () => {
      const onValueChange = await open({ defaultValue: [text('a '), ann, text(' b')] })
      await keys('{ControlOrMeta>}a{/ControlOrMeta}{Backspace}')
      expect(lastValue(onValueChange)).toEqual([])
      await keys('ok')
      expect(lastValue(onValueChange)).toEqual([text('ok')])
    })

    it('moves through empty lines and lines that start with a token', async () => {
      const onValueChange = await open({
        multiline: true,
        defaultValue: [ann, text('\n\n'), ben],
      })
      await keys('{ArrowUp}x')
      expect(lastValue(onValueChange)).toEqual([ann, text('\nx\n'), ben])
    })

    it('breaks lines after a token and deletes them one at a time', async () => {
      const onValueChange = await open({ multiline: true, defaultValue: [ann] })
      await keys('{Enter}{Enter}x')
      expect(lastValue(onValueChange)).toEqual([ann, text('\n\nx')])
      await keys('{Backspace}{Backspace}')
      expect(lastValue(onValueChange)).toEqual([ann, text('\n')])
    })

    it('steps over a token in visual order in right-to-left text', async () => {
      const onValueChange = await open(
        { defaultValue: [text('שלום '), ann, text(' עולם')] },
        { dir: 'rtl', style: { display: 'block' } },
      )
      await keys('{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}x')
      expect(lastValue(onValueChange)).toEqual([text('שלום x'), ann, text(' עולם')])
    })

    it('undoes with the platform shortcut', async () => {
      await open({ defaultValue: [ann] })
      await keys('ab')
      await keys('{ControlOrMeta>}z{/ControlOrMeta}')
      expect(shown()).toBe('Ann')
      await keys('{Shift>}{ControlOrMeta>}z{/ControlOrMeta}{/Shift}')
      expect(shown()).toBe('Annab')
    })

    it.runIf(isChromium())('copies and pastes a token through the clipboard', async () => {
      const onValueChange = await open({ defaultValue: [ann] })
      await keys('{ControlOrMeta>}a{/ControlOrMeta}')
      await keys('{ControlOrMeta>}c{/ControlOrMeta}')
      await keys('{ArrowRight}')
      await keys('{ControlOrMeta>}v{/ControlOrMeta}')
      expect(lastValue(onValueChange)).toEqual([ann, ann])
    })

    it.runIf(isChromium())('composes beside a token while a controlled value changes', async () => {
      const onValueChange = vi.fn()
      await render(<Controlled initial={[ann]} rootProps={{ onValueChange }} />)
      await focus()
      await act(async () => {
        document.getSelection()!.selectAllChildren(input())
        document.getSelection()!.collapseToEnd()
      })
      const { cdp } = await import('vitest/browser')
      const session = cdp() as unknown as { send(method: string, params: object): Promise<void> }
      onTestFinished(() =>
        session.send('Input.imeSetComposition', { text: '', selectionStart: 0, selectionEnd: 0 }),
      )
      await act(async () => {
        await session.send('Input.imeSetComposition', {
          text: 'に',
          selectionStart: 1,
          selectionEnd: 1,
        })
      })
      await settle()
      const node = document.getSelection()!.focusNode
      await act(async () => {
        await session.send('Input.imeSetComposition', {
          text: 'にほ',
          selectionStart: 2,
          selectionEnd: 2,
        })
      })
      await settle()
      expect(document.getSelection()!.focusNode).toBe(node)
      await act(async () => {
        await session.send('Input.insertText', { text: '日本' })
      })
      await settle()
      await wait(60)
      expect(lastValue(onValueChange)).toEqual([ann, text('日本')])
      expect(shown()).toBe('Ann日本')
    })
  })
})
