import * as React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { InlineCompletion } from '@base-ui/react/inline-completion'
import { Dialog } from '@base-ui/react/dialog'
import { Field } from '@base-ui/react/field'
import { PromptInput } from '@base-ui/react/prompt-input'
import { act } from '@mui/internal-test-utils'
import { renderedAttributeNames } from '../neutral/hydration'
import { frames, reasons, settle, tick, values } from '../neutral/timing'
import {
  Completion,
  KEY_HINT,
  SUGGESTION,
  accept,
  byId,
  compose,
  descriptions,
  edit,
  ghost,
  input,
  key,
  marked,
  moveCaret,
  requests,
  root,
  status,
  suggest,
  type,
  wordKey,
} from './fixtures'

/**
 * The behavior tests of InlineCompletion, written once in the neutral form and run on every adapter
 * and on the React mirror. jsdom has no layout, so what a position or a size decides runs in the
 * browsers only.
 */
describe('<InlineCompletion />', () => {
  const { render, renderToString } = createRenderer()
  const world = () => SUGGESTION

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  async function shown(rootProps: Record<string, any> = {}, inputProps: Record<string, any> = {}) {
    const result = await render(
      <Completion rootProps={{ suggestionAction: world, ...rootProps }} inputProps={inputProps} />,
    )
    await suggest()
    expect(ghost().textContent).toBe(SUGGESTION)
    return result
  }

  describe('markup', () => {
    it('renders the field, a hidden ghost, a hidden Accept and the status last', async () => {
      await render(<Completion />)
      expect(input().tagName).toBe('TEXTAREA')
      expect(input()).toHaveAttribute('writingsuggestions', 'false')
      expect(input()).not.toHaveAttribute('aria-autocomplete')
      expect(ghost()).toHaveAttribute('aria-hidden', 'true')
      expect(ghost().textContent).toBe('')
      expect(accept()).toHaveAttribute('type', 'button')
      expect(accept()).toHaveAttribute('tabindex', '-1')
      expect(accept().hidden).toBe(true)
      expect(root().lastElementChild).toBe(status())
      expect(status()).toHaveAttribute('aria-live', 'polite')
      for (const element of [root(), input(), ghost(), accept()]) {
        expect(element).not.toHaveAttribute('data-suggestion')
      }
    })

    it('marks every part while a suggestion is shown and leaves the value alone', async () => {
      await shown()
      for (const element of [root(), input(), ghost(), accept()]) {
        expect(element).toHaveAttribute('data-suggestion')
      }
      expect(accept().hidden).toBe(false)
      expect(input().value).toBe('hello')
    })

    it("keeps its own inline styles beside the app's", async () => {
      await render(
        <Completion
          rootProps={{ style: { color: 'rgb(1, 2, 3)' } }}
          ghostProps={{ style: { color: 'rgb(4, 5, 6)' } }}
        />,
      )
      expect(root().style.position).toBe('relative')
      expect(root().style.color).toBe('rgb(1, 2, 3)')
      expect(ghost().style.position).toBe('absolute')
      expect(ghost().style.pointerEvents).toBe('none')
      expect(ghost().style.color).toBe('rgb(4, 5, 6)')
    })

    it('describes the field by the key hint, rendered right after it', async () => {
      await render(<Completion />)
      expect(descriptions(input())).toEqual([KEY_HINT])
      expect(input().nextElementSibling!.textContent).toBe(KEY_HINT)
    })

    it.each([
      { name: 'an empty `labels.keyHint`', rootProps: { labels: { keyHint: '' } } },
      { name: '`disabled`', rootProps: { disabled: true } },
    ])('leaves the key hint out with $name', async ({ rootProps }) => {
      await render(<Completion rootProps={rootProps} />)
      expect(descriptions(input())).toEqual([])
    })

    it('names the Accept by `labels.accept` unless it has text or `aria-labelledby`', async () => {
      const { unmount } = await render(<Completion rootProps={{ labels: { accept: 'Take' } }} />)
      expect(accept()).toHaveAttribute('aria-label', 'Take')
      await unmount()
      const second = await render(<Completion acceptProps={{ children: 'Use it' }} />)
      await settle()
      expect(accept()).not.toHaveAttribute('aria-label')
      await second.unmount()
      await render(<Completion acceptProps={{ 'aria-labelledby': 'elsewhere' }} />)
      expect(accept()).not.toHaveAttribute('aria-label')
      expect(accept()).toHaveAttribute('aria-labelledby', 'elsewhere')
    })

    it('is the control of a Field, which names and describes it', async () => {
      await render(
        <Field.Root name="reply">
          <Field.Label>Message</Field.Label>
          <InlineCompletion.Root>
            <InlineCompletion.Input data-testid="input" />
          </InlineCompletion.Root>
          <Field.Description>Be brief.</Field.Description>
        </Field.Root>,
      )
      await settle()
      expect(input()).toHaveAttribute('name', 'reply')
      expect(input().labels![0]!.textContent).toBe('Message')
      expect(descriptions(input())).toEqual(expect.arrayContaining([KEY_HINT, 'Be brief.']))
    })
  })

  describe('the request', () => {
    it('follows a pause in typing and carries the text', async () => {
      const { calls, suggestionAction } = requests()
      await render(<Completion rootProps={{ suggestionAction }} />)
      await edit('hel')
      await tick(299)
      await type('lo')
      await tick(299)
      expect(calls).toHaveLength(0)
      await tick(1)
      expect(calls.map((call) => call.value)).toEqual(['hello'])
      expect(root()).toHaveAttribute('data-pending')
      await act(async () => calls[0]!.resolve(SUGGESTION))
      expect(root()).not.toHaveAttribute('data-pending')
      expect(ghost().textContent).toBe(SUGGESTION)
    })

    it('waits for `delay` and asks from `minLength`', async () => {
      const suggestionAction = vi.fn(world)
      await render(<Completion rootProps={{ suggestionAction, delay: 50, minLength: 4 }} />)
      await edit('abc')
      await tick(1000)
      expect(suggestionAction).not.toHaveBeenCalled()
      await type('d')
      await tick(49)
      expect(suggestionAction).not.toHaveBeenCalled()
      await tick(1)
      expect(suggestionAction).toHaveBeenCalledTimes(1)
    })

    it.each([
      { name: 'a deletion', inputType: 'deleteContentBackward', caret: 4 },
      { name: 'an undo', inputType: 'historyUndo', caret: 4 },
      { name: 'typing before the end', inputType: 'insertText', caret: 2 },
    ])('does not follow $name', async ({ inputType, caret }) => {
      const suggestionAction = vi.fn(world)
      await render(<Completion rootProps={{ suggestionAction }} />)
      await edit('hell', inputType, caret)
      await tick(1000)
      expect(suggestionAction).not.toHaveBeenCalled()
      await type('o')
      await tick(1000)
      expect(suggestionAction).toHaveBeenCalledTimes(1)
    })

    it.each([
      { name: 'disabled', rootProps: { disabled: true }, inputProps: {} },
      { name: 'read-only', rootProps: {}, inputProps: { readOnly: true } },
      { name: 'over an open popup', rootProps: {}, inputProps: { 'aria-expanded': 'true' } },
    ])('does not run while the field is $name', async ({ rootProps, inputProps }) => {
      const suggestionAction = vi.fn(world)
      await render(
        <Completion rootProps={{ suggestionAction, ...rootProps }} inputProps={inputProps} />,
      )
      await suggest()
      await tick(1000)
      expect(suggestionAction).not.toHaveBeenCalled()
    })

    it('is aborted by an edit, and its late result is not shown', async () => {
      const { calls, suggestionAction } = requests()
      await render(<Completion rootProps={{ suggestionAction }} />)
      await suggest()
      expect(calls[0]!.signal.aborted).toBe(false)
      await type('!')
      expect(calls[0]!.signal.aborted).toBe(true)
      expect(root()).not.toHaveAttribute('data-pending')
      await act(async () => calls[0]!.resolve(SUGGESTION))
      expect(ghost().textContent).toBe('')
    })

    it('is aborted when the caret moves, and a result for the old place is dropped', async () => {
      const { calls, suggestionAction } = requests()
      await render(<Completion rootProps={{ suggestionAction }} />)
      await suggest()
      await moveCaret(1)
      expect(calls[0]!.signal.aborted).toBe(true)
      await moveCaret(5)
      await act(async () => calls[0]!.resolve(SUGGESTION))
      expect(ghost().textContent).toBe('')
    })

    it('goes on with a new `suggestionAction`, and is aborted when it is removed', async () => {
      const { calls, suggestionAction } = requests()
      const { setProps } = await render(<Completion rootProps={{ suggestionAction }} />)
      await suggest()
      await setProps({ rootProps: { suggestionAction: () => ' other' } })
      expect(calls[0]!.signal.aborted).toBe(false)
      await setProps({ rootProps: { suggestionAction: undefined } })
      expect(calls[0]!.signal.aborted).toBe(true)
      await act(async () => calls[0]!.resolve(SUGGESTION))
      expect(ghost().textContent).toBe('')
    })

    it('is aborted when the field loses focus', async () => {
      const { calls, suggestionAction } = requests()
      await render(<Completion rootProps={{ suggestionAction }} />)
      await suggest()
      await act(async () => input().blur())
      expect(calls[0]!.signal.aborted).toBe(true)
    })

    it('shows and says nothing when it fails, and asks again after more typing', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const { calls, suggestionAction } = requests()
      await render(<Completion rootProps={{ suggestionAction }} />)
      await suggest()
      await act(async () => calls[0]!.reject(new Error('HTTP 503 for the reply')))
      await tick(2000)
      expect(ghost().textContent).toBe('')
      expect(status().textContent).toBe('')
      expect(root()).not.toHaveAttribute('data-pending')
      expect(warn.mock.calls.join()).toContain('HTTP 503 for the reply')
      await type('!')
      await tick(300)
      expect(calls).toHaveLength(2)
      warn.mockRestore()
    })
  })

  describe('the suggestion', () => {
    it('stays while its next characters are typed, without another request', async () => {
      const suggestionAction = vi.fn(() => 'lo world')
      const onSuggestionChange = vi.fn()
      await render(<Completion rootProps={{ suggestionAction, onSuggestionChange }} />)
      await suggest('hel')
      await type('l')
      expect(ghost().textContent).toBe('o world')
      expect(values(onSuggestionChange)).toEqual(['lo world', 'o world'])
      expect(reasons(onSuggestionChange)).toEqual(['none', 'input-change'])
      await tick(1000)
      expect(suggestionAction).toHaveBeenCalledTimes(1)
    })

    it('goes with any other edit, and another is asked for', async () => {
      await shown()
      await type('?')
      expect(ghost().textContent).toBe('')
      await tick(300)
      expect(ghost().textContent).toBe(SUGGESTION)
    })

    it.each([
      { name: 'the caret moves', reason: 'none', act: () => moveCaret(1) },
      {
        name: 'the field loses focus',
        reason: 'focus-out',
        act: () => act(async () => input().blur()),
      },
    ])('goes when $name', async ({ reason, act: leave }) => {
      const onSuggestionChange = vi.fn()
      await shown({ onSuggestionChange })
      await leave()
      expect(ghost().textContent).toBe('')
      expect(marked()).toBe(false)
      expect(values(onSuggestionChange).at(-1)).toBe('')
      expect(reasons(onSuggestionChange).at(-1)).toBe(reason)
    })

    it('is cut to the room under `maxLength`', async () => {
      await render(
        <Completion rootProps={{ suggestionAction: world }} inputProps={{ maxLength: 8 }} />,
      )
      await suggest()
      expect(ghost().textContent).toBe(' wo')
      await key('Tab')
      expect(input().value).toBe('hello wo')
    })

    it('shows `defaultSuggestion` once the field is focused at its end', async () => {
      await render(
        <Completion
          rootProps={{ defaultSuggestion: SUGGESTION }}
          inputProps={{ defaultValue: 'hello' }}
        />,
      )
      expect(ghost().textContent).toBe('')
      await act(async () => {
        input().focus()
        input().setSelectionRange(5, 5)
      })
      await moveCaret(5)
      expect(ghost().textContent).toBe(SUGGESTION)
    })

    it('keeps `defaultSuggestion` for a caret that gets to the end later', async () => {
      await render(
        <Completion
          rootProps={{ defaultSuggestion: SUGGESTION }}
          inputProps={{ defaultValue: 'hello' }}
        />,
      )
      await act(async () => {
        input().focus()
        input().setSelectionRange(2, 2)
      })
      await moveCaret(2)
      expect(ghost().textContent).toBe('')
      await moveCaret(5)
      expect(ghost().textContent).toBe(SUGGESTION)
    })

    it('goes when another field takes the place of the first', async () => {
      const onSuggestionChange = vi.fn()
      const rootProps = { suggestionAction: world, onSuggestionChange }
      const { setProps } = await render(
        <Completion fieldKey="a" rootProps={rootProps} inputProps={{ defaultValue: '' }} />,
      )
      await suggest()
      expect(ghost().textContent).toBe(SUGGESTION)
      const first = input()
      await setProps({ fieldKey: 'b', inputProps: { defaultValue: 'other' } })
      expect(input()).not.toBe(first)
      await act(async () => {
        input().focus()
        input().setSelectionRange(5, 5)
      })
      await moveCaret(5)
      expect(input().value).toBe('other')
      expect(ghost().textContent).toBe('')
      expect(values(onSuggestionChange).at(-1)).toBe('')
    })

    it("shows the app's own `suggestion` that comes with a new `value`", async () => {
      const { setProps } = await render(
        <Completion rootProps={{ suggestion: '' }} inputProps={{ value: 'a' }} />,
      )
      await act(async () => {
        input().focus()
        input().setSelectionRange(1, 1)
      })
      await tick(0)
      await setProps({ rootProps: { suggestion: SUGGESTION }, inputProps: { value: 'hello' } })
      await act(async () => input().setSelectionRange(5, 5))
      await moveCaret(5)
      expect(input().value).toBe('hello')
      expect(ghost().textContent).toBe(SUGGESTION)
    })

    it("shows the app's own `suggestion` as it streams", async () => {
      const onSuggestionChange = vi.fn()
      const { setProps } = await render(
        <Completion rootProps={{ suggestion: '', onSuggestionChange }} />,
      )
      await edit('hello')
      await setProps({ rootProps: { suggestion: ' wor', onSuggestionChange } })
      expect(ghost().textContent).toBe(' wor')
      await setProps({ rootProps: { suggestion: SUGGESTION, onSuggestionChange } })
      expect(ghost().textContent).toBe(SUGGESTION)
      expect(onSuggestionChange).not.toHaveBeenCalled()
      await type(' ')
      expect(values(onSuggestionChange)).toEqual(['world'])
    })

    it('waits for the app when `suggestion` is controlled', async () => {
      const onSuggestionChange = vi.fn()
      await render(
        <Completion rootProps={{ suggestion: '', onSuggestionChange, suggestionAction: world }} />,
      )
      await suggest()
      expect(values(onSuggestionChange)).toEqual([SUGGESTION])
      expect(ghost().textContent).toBe('')
    })
  })

  describe('the keys', () => {
    it('accepts with Tab once and keeps focus, and the next Tab leaves', async () => {
      const onAccept = vi.fn()
      const suggestionAction = vi.fn(world)
      const { user } = await shown({ onAccept, suggestionAction })
      vi.useRealTimers()
      await user.tab()
      expect(input().value).toBe('hello world')
      expect(input().selectionStart).toBe(11)
      expect(input()).toHaveFocus()
      expect(ghost().textContent).toBe('')
      expect(values(onAccept)).toEqual([SUGGESTION])
      expect(onAccept.mock.calls[0]![1]).toMatchObject({ reason: 'keyboard', unit: 'all' })
      await user.tab()
      expect(input()).not.toHaveFocus()
      expect(input().value).toBe('hello world')
      expect(suggestionAction).toHaveBeenCalledTimes(1)
    })

    it('moves focus with Shift+Tab while a suggestion is shown', async () => {
      const { user } = await shown()
      vi.useRealTimers()
      await user.tab({ shift: true })
      expect(input()).not.toHaveFocus()
      expect(input().value).toBe('hello')
    })

    it('moves focus with Tab without a suggestion', async () => {
      const { user } = await render(<Completion />)
      await edit('hello')
      vi.useRealTimers()
      await user.tab()
      expect(input()).not.toHaveFocus()
    })

    it('leaves Enter and every modified key to the field', async () => {
      await shown()
      expect(await key('Enter')).toBe(true)
      expect(await key('ArrowRight', { shiftKey: true })).toBe(true)
      expect(await key('ArrowRight', { altKey: true })).toBe(true)
      expect(input().value).toBe('hello')
    })

    it.each([
      { dir: 'ltr', forward: 'ArrowRight', back: 'ArrowLeft' },
      { dir: 'rtl', forward: 'ArrowLeft', back: 'ArrowRight' },
    ])('accepts with $forward in $dir', async ({ dir, forward, back }) => {
      await shown({}, { style: { direction: dir } })
      expect(await key(back)).toBe(true)
      expect(input().value).toBe('hello')
      expect(await key(forward)).toBe(false)
      expect(input().value).toBe('hello world')
    })

    it('accepts word by word until nothing is left, without another request', async () => {
      const onAccept = vi.fn()
      const suggestionAction = vi.fn(() => ' big world')
      await render(<Completion rootProps={{ suggestionAction, onAccept }} />)
      await suggest()
      expect(await key('ArrowRight', wordKey())).toBe(false)
      expect(input().value).toBe('hello big')
      expect(ghost().textContent).toBe(' world')
      expect(await key('ArrowRight', wordKey())).toBe(false)
      expect(input().value).toBe('hello big world')
      expect(ghost().textContent).toBe('')
      expect(onAccept.mock.calls.map((call) => call[1].unit)).toEqual(['word', 'word'])
      expect(await key('ArrowRight', wordKey())).toBe(true)
      await tick(1000)
      expect(suggestionAction).toHaveBeenCalledTimes(1)
    })

    it('dismisses with Escape and asks again only after more typing', async () => {
      const onDismiss = vi.fn()
      const suggestionAction = vi.fn(world)
      await shown({ onDismiss, suggestionAction })
      expect(await key('Escape')).toBe(false)
      expect(ghost().textContent).toBe('')
      expect(input().value).toBe('hello')
      expect(onDismiss.mock.calls.map(([details]) => details.reason)).toEqual(['escape-key'])
      expect(await key('Escape')).toBe(true)
      await tick(1000)
      expect(suggestionAction).toHaveBeenCalledTimes(1)
      await type('!')
      await tick(300)
      expect(suggestionAction).toHaveBeenCalledTimes(2)
    })

    it('changes nothing when `onAccept` or `onDismiss` cancels, and Tab moves focus', async () => {
      const cancel = (...args: any[]) => args.at(-1).cancel()
      await shown({ onAccept: cancel, onDismiss: cancel })
      expect(await key('Tab')).toBe(true)
      await key('Escape')
      expect(input().value).toBe('hello')
      expect(ghost().textContent).toBe(SUGGESTION)
    })

    it('closes only the suggestion with Escape in a Dialog, then the Dialog', async () => {
      const onOpenChange = vi.fn()
      await render(
        <Dialog.Root defaultOpen onOpenChange={onOpenChange}>
          <Dialog.Portal>
            <Dialog.Popup>
              <Completion rootProps={{ suggestionAction: world }} />
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>,
      )
      await settle()
      await suggest()
      await key('Escape')
      expect(ghost().textContent).toBe('')
      expect(onOpenChange).not.toHaveBeenCalled()
      await key('Escape')
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0]![0]).toBe(false)
    })

    it.skipIf(isJSDOM)('gives the accepted text to undo', async () => {
      await shown()
      await key('Tab')
      expect(input().value).toBe('hello world')
      await act(async () => {
        document.execCommand('undo')
      })
      expect(input().value).toBe('hello')
    })
  })

  describe('an input method', () => {
    it('hides the suggestion, asks for nothing, and asks again once it ends', async () => {
      const { calls, suggestionAction } = requests()
      await render(<Completion rootProps={{ suggestionAction }} />)
      await suggest('a')
      await compose('compositionstart')
      expect(calls[0]!.signal.aborted).toBe(true)
      await edit('aに', 'insertCompositionText')
      await tick(1000)
      expect(calls).toHaveLength(1)
      await compose('compositionend')
      await tick(300)
      expect(calls.map((call) => call.value)).toEqual(['a', 'aに'])
      await act(async () => calls[1]!.resolve('ほん'))
      expect(ghost().textContent).toBe('ほん')
      await compose('compositionstart')
      expect(ghost().textContent).toBe('')
    })

    it.each(['Tab', 'Escape'])('keeps a composing %s, also after Safari ended it', async (name) => {
      await shown()
      expect(await key(name, { isComposing: true })).toBe(true)
      expect(await key(name, { keyCode: 229 })).toBe(true)
      expect(input().value).toBe('hello')
      expect(await key(name)).toBe(false)
    })
  })

  describe('the Accept', () => {
    it('accepts on a press, keeps focus in the field and says so', async () => {
      const onAccept = vi.fn()
      const { user } = await shown({ onAccept })
      vi.useRealTimers()
      await user.click(accept())
      expect(input().value).toBe('hello world')
      expect(input()).toHaveFocus()
      expect(accept().hidden).toBe(true)
      expect(status()).toHaveTextContent('Accepted')
      expect(onAccept.mock.calls[0]![1]).toMatchObject({ reason: 'accept-press', unit: 'all' })
    })
  })

  describe('the announcement', () => {
    it('waits, names the keys the first time only, and is not repeated', async () => {
      await shown()
      await tick(999)
      expect(status().textContent).toBe('')
      await tick(1)
      expect(status().textContent!.trim()).toBe(
        'Suggestion: world. Press Tab to accept, Escape to dismiss.',
      )
      await type('?')
      expect(status().textContent).toBe('')
      await tick(1300)
      expect(status().textContent!.trim()).toBe('Suggestion: world')
    })

    it('is dropped by typing, also of the suggestion itself', async () => {
      await shown()
      await tick(500)
      await type(' ')
      expect(ghost().textContent).toBe('world')
      await tick(5000)
      expect(status().textContent).toBe('')
    })

    it('follows `announceDelay` and `labels.suggestion`', async () => {
      await shown({ announceDelay: 10, labels: { suggestion: 'Öneri: {suggestion}' } })
      await tick(10)
      expect(status().textContent!.trim()).toBe('Öneri: world')
    })
  })

  describe('actionsRef', () => {
    it('requests, accepts and dismisses', async () => {
      const actionsRef = React.createRef<any>()
      await render(
        <Completion
          rootProps={{ actionsRef, suggestionAction: world }}
          inputProps={{ defaultValue: 'hello' }}
        />,
      )
      await act(async () => {
        input().focus()
        input().setSelectionRange(5, 5)
      })
      await act(async () => actionsRef.current.request())
      expect(ghost().textContent).toBe(SUGGESTION)
      await act(async () => actionsRef.current.dismiss())
      expect(ghost().textContent).toBe('')
      await act(async () => actionsRef.current.request())
      await act(async () => actionsRef.current.accept())
      expect(input().value).toBe('hello world')
    })
  })

  describe('in a form', () => {
    function Form(props: { onSubmit: (data: FormData) => void }) {
      return (
        <form
          data-testid="form"
          onSubmit={(event) => {
            event.preventDefault()
            props.onSubmit(new FormData(event.currentTarget))
          }}
        >
          <Completion rootProps={{ suggestionAction: world }} inputProps={{ name: 'reply' }} />
        </form>
      )
    }

    it('submits the typed text only, and the suggestion goes', async () => {
      const onSubmit = vi.fn()
      await render(<Form onSubmit={onSubmit} />)
      await suggest()
      await act(async () => (byId('form') as HTMLFormElement).requestSubmit())
      expect(onSubmit.mock.calls[0]![0].get('reply')).toBe('hello')
      expect([...onSubmit.mock.calls[0]![0].keys()]).toEqual(['reply'])
      expect(ghost().textContent).toBe('')
    })

    it('drops the suggestion on a reset', async () => {
      await render(<Form onSubmit={() => {}} />)
      await suggest()
      await act(async () => (byId('form') as HTMLFormElement).reset())
      await tick(0)
      expect(input().value).toBe('')
      expect(ghost().textContent).toBe('')
    })
  })

  describe('a single line', () => {
    it('is an input without rows that takes the first line only', async () => {
      await render(
        <Completion
          rootProps={{ suggestionAction: () => ' world\nand more' }}
          inputProps={{ render: <input /> }}
        />,
      )
      expect(input().tagName).toBe('INPUT')
      expect(input()).not.toHaveAttribute('rows')
      await suggest()
      expect(ghost().textContent).toBe(SUGGESTION)
      await key('Tab')
      expect(input().value).toBe('hello world')
    })
  })

  describe('around a PromptInput', () => {
    function Prompt(props: { promptProps?: Record<string, any> }) {
      return (
        <InlineCompletion.Root data-testid="root" suggestionAction={world}>
          <PromptInput.Root {...props.promptProps}>
            <PromptInput.Input aria-label="Message" data-testid="input" />
            <PromptInput.Submit />
          </PromptInput.Root>
          <InlineCompletion.Ghost data-testid="ghost" />
        </InlineCompletion.Root>
      )
    }

    it('suggests in its Input, which both key hints describe', async () => {
      await render(<Prompt />)
      expect(descriptions(input())).toEqual(
        expect.arrayContaining([KEY_HINT, 'Press Enter to send, Shift+Enter for a new line']),
      )
      expect(input()).toHaveAttribute('writingsuggestions', 'false')
      await suggest()
      expect(input()).toHaveAttribute('data-suggestion')
      expect(ghost().textContent).toBe(SUGGESTION)
    })

    it('sends the typed text with Enter, and what was accepted after a Tab', async () => {
      const onSubmit = vi.fn()
      await render(<Prompt promptProps={{ onSubmit }} />)
      await suggest()
      await key('Enter')
      expect(onSubmit.mock.calls[0]![0].text).toBe('hello')
      expect(ghost().textContent).toBe('')
      await suggest()
      await key('Tab')
      await key('Enter')
      expect(onSubmit.mock.calls[1]![0].text).toBe('hello world')
    })

    it('dismisses with the first Escape and stops the reply with the second', async () => {
      const onStop = vi.fn()
      await render(<Prompt promptProps={{ status: 'streaming', stopOnEscape: true, onStop }} />)
      await suggest()
      await key('Escape')
      expect(ghost().textContent).toBe('')
      expect(onStop).not.toHaveBeenCalled()
      await key('Escape')
      expect(onStop).toHaveBeenCalledTimes(1)
    })
  })

  describe.skipIf(isJSDOM)('layout', () => {
    const style = {
      boxSizing: 'border-box',
      width: 200,
      padding: 8,
      font: '16px / 24px monospace',
      resize: 'none',
    } as const

    it('writes the caret variables while a suggestion is shown', async () => {
      await render(<Completion rootProps={{ suggestionAction: world }} inputProps={{ style }} />)
      expect(root().style.getPropertyValue('--inline-completion-caret-x')).toBe('')
      await suggest()
      const x = parseFloat(root().style.getPropertyValue('--inline-completion-caret-x'))
      const height = parseFloat(root().style.getPropertyValue('--inline-completion-caret-height'))
      expect(x).toBeGreaterThan(40)
      expect(height).toBeGreaterThan(10)
      await key('Escape')
      expect(root().style.getPropertyValue('--inline-completion-caret-x')).toBe('')
    })

    it('grows the field with the suggestion and shrinks it again', async () => {
      const long = ' and then a long continuation that wraps over several lines of the field'
      await render(
        <Completion rootProps={{ suggestionAction: () => long }} inputProps={{ style }} />,
      )
      await edit('hello')
      await frames(2)
      const before = input().offsetHeight
      await tick(300)
      await frames(2)
      expect(input().offsetHeight).toBeGreaterThan(before)
      await key('Escape')
      await frames(2)
      expect(input().offsetHeight).toBe(before)
    })
  })

  describe('server', () => {
    const server = (
      <Completion rootProps={{ suggestionAction: world }} inputProps={{ defaultValue: 'hello' }} />
    )

    it('renders the value, the key hint, an empty ghost and status, and a hidden Accept', async () => {
      const { container } = await renderToString(server)
      const textarea = container.querySelector('textarea')!
      expect(textarea.value).toBe('hello')
      const hint = textarea.getAttribute('aria-describedby')!
      expect(container.querySelector(`[id="${hint}"]`)!.textContent).toBe(KEY_HINT)
      expect(container.querySelector('[data-testid="ghost"]')!.textContent).toBe('')
      expect(container.querySelector('[role="status"]')!.textContent).toBe('')
      expect(
        container.querySelector<HTMLButtonElement>('button[data-testid="accept"]')!.hidden,
      ).toBe(true)
    })

    it('hydrates with no warning or error and keeps the attributes of the field', async () => {
      const { container, hydrate } = await renderToString(server)
      const textarea = container.querySelector('textarea')!
      const before = renderedAttributeNames(textarea).map((name) => [
        name,
        textarea.getAttribute(name),
      ])
      await expect(async () => {
        await expect(async () => {
          await hydrate()
        }).not.toErrorDev()
      }).not.toWarnDev()
      expect(before.map(([name]) => [name, input().getAttribute(name!)])).toEqual(before)
    })
  })
})
