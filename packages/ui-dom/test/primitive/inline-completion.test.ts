// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { loadInlineCompletion, press, renderInlineCompletion } from '../inline-completion-fixture'
import type { Loaded } from '../inline-completion-fixture'

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms)

function requests() {
  const calls: {
    value: string
    signal: AbortSignal
    resolve(text: string): void
    reject(error: Error): void
  }[] = []
  const suggestionAction = ({ value }: { value: string }, { signal }: { signal: AbortSignal }) =>
    new Promise<string>((resolve, reject) => {
      calls.push({ value, signal, resolve, reject })
    })
  return { calls, suggestionAction }
}

describe('inlineCompletionPrimitive', () => {
  let s: Loaded
  let warnings: string[]
  const cleanups: (() => void)[] = []

  beforeAll(async () => {
    s = await loadInlineCompletion(loadKernel)
  })
  beforeEach(() => {
    vi.useFakeTimers()
    warnings = []
    vi.spyOn(console, 'warn').mockImplementation((...args) => void warnings.push(args.join(' ')))
    vi.spyOn(console, 'error').mockImplementation((...args) => void warnings.push(args.join(' ')))
  })
  afterEach(() => {
    for (const cleanup of cleanups.splice(0).reverse()) cleanup()
    document.body.innerHTML = ''
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  const render = (
    ...args: Parameters<typeof renderInlineCompletion> extends [any, ...infer R] ? R : never
  ) => {
    const rendered = renderInlineCompletion(s, ...args)
    cleanups.push(rendered.unmount)
    rendered.input.focus()
    return rendered
  }
  const shown = async (
    options: Record<string, unknown> = {},
    more: Parameters<typeof renderInlineCompletion>[2] = {},
  ) => {
    const rendered = render({ suggestionAction: () => ' world', ...options }, more)
    rendered.type('hello')
    await wait(300)
    expect(rendered.ghost.textContent).toBe(' world')
    return rendered
  }

  describe('the parts', () => {
    it('render hidden until a suggestion is shown, then marked', async () => {
      const rendered = render({ suggestionAction: () => ' world' })
      const { accept, element, ghost, input, status } = rendered
      expect(ghost.getAttribute('aria-hidden')).toBe('true')
      expect(ghost.textContent).toBe('')
      expect(accept.hidden).toBe(true)
      expect(accept.getAttribute('tabindex')).toBe('-1')
      expect(accept.getAttribute('type')).toBe('button')
      expect(input.getAttribute('writingsuggestions')).toBe('false')
      expect(input.hasAttribute('aria-autocomplete')).toBe(false)
      expect(status.getAttribute('role')).toBe('status')
      for (const each of [element, input, ghost, accept]) {
        expect(each.hasAttribute('data-suggestion')).toBe(false)
      }
      rendered.type('hello')
      await wait(300)
      expect(accept.hidden).toBe(false)
      for (const each of [element, input, ghost, accept]) {
        expect(each.getAttribute('data-suggestion')).toBe('')
      }
      expect(input.value).toBe('hello')
    })

    it('name the Accept unless it has text of its own', async () => {
      const { accept } = render({ labels: { accept: 'Kabul et' } })
      expect(accept.getAttribute('aria-label')).toBe('Kabul et')
      accept.textContent = 'Take it'
      await wait(0)
      expect(accept.hasAttribute('aria-label')).toBe(false)
    })

    it('render the key hint while suggestions are on and it has text', () => {
      const hint = (options: Record<string, unknown>) => {
        const { root } = render(options)
        return root.part('keyHint' as never).evaluate().present
      }
      expect(hint({})).toBe(true)
      expect(hint({ disabled: true })).toBe(false)
      expect(hint({ labels: { keyHint: '' } })).toBe(false)
      expect(s.inlineCompletionKeyHint({}, { labels: undefined })).toBe(
        'Suggestions may appear. Tab accepts.',
      )
    })
  })

  describe('the request', () => {
    it('follows a pause in typing and carries the text', async () => {
      const { calls, suggestionAction } = requests()
      const { element, type } = render({ suggestionAction })
      type('hel')
      await wait(299)
      type('lo')
      await wait(299)
      expect(calls).toHaveLength(0)
      await wait(1)
      expect(calls.map((call) => call.value)).toEqual(['hello'])
      expect(element.hasAttribute('data-pending')).toBe(true)
      calls[0]!.resolve(' world')
      await wait(0)
      expect(element.hasAttribute('data-pending')).toBe(false)
      expect(element.hasAttribute('data-suggestion')).toBe(true)
    })

    it('waits for `delay` and asks from `minLength`', async () => {
      const suggestionAction = vi.fn(() => ' more')
      const { type } = render({ suggestionAction, delay: 50, minLength: 4 })
      type('abc')
      await wait(1000)
      expect(suggestionAction).not.toHaveBeenCalled()
      type('d')
      await wait(49)
      expect(suggestionAction).not.toHaveBeenCalled()
      await wait(1)
      expect(suggestionAction).toHaveBeenCalledTimes(1)
    })

    it.each([
      { name: 'a deletion', inputType: 'deleteContentBackward' },
      { name: 'an undo', inputType: 'historyUndo' },
      { name: 'a value written from script', inputType: undefined },
    ])('does not follow $name', async ({ inputType }) => {
      const suggestionAction = vi.fn(() => ' more')
      const { edit } = render({ suggestionAction }, { value: 'hello' })
      edit('hell', inputType)
      await wait(1000)
      expect(suggestionAction).not.toHaveBeenCalled()
      edit('hello', 'insertText')
      await wait(1000)
      expect(suggestionAction).toHaveBeenCalledTimes(1)
    })

    it('does not follow typing before the end of the text', async () => {
      const suggestionAction = vi.fn(() => ' more')
      const { edit } = render({ suggestionAction })
      edit('hello', 'insertText', 2)
      await wait(1000)
      expect(suggestionAction).not.toHaveBeenCalled()
    })

    it.each([
      { name: 'disabled', options: { disabled: true }, set: () => {} },
      {
        name: 'read-only',
        options: {},
        set: (input: HTMLTextAreaElement) => {
          input.readOnly = true
        },
      },
      {
        name: 'behind an open popup',
        options: {},
        set: (input: HTMLTextAreaElement) => input.setAttribute('aria-expanded', 'true'),
      },
    ])('does not run while the field is $name', async ({ options, set }) => {
      const suggestionAction = vi.fn(() => ' more')
      const { input, type } = render({ suggestionAction, ...options })
      set(input)
      type('hello')
      await wait(1000)
      expect(suggestionAction).not.toHaveBeenCalled()
    })

    it('is aborted by an edit, and its late result is not shown', async () => {
      const { calls, suggestionAction } = requests()
      const { element, ghost, type } = render({ suggestionAction })
      type('hello')
      await wait(300)
      expect(calls[0]!.signal.aborted).toBe(false)
      type('!')
      expect(calls[0]!.signal.aborted).toBe(true)
      expect(element.hasAttribute('data-pending')).toBe(false)
      calls[0]!.resolve(' world')
      await wait(0)
      expect(ghost.textContent).toBe('')
    })

    it('is aborted when the caret moves, the field loses focus or the parts go', async () => {
      const { calls, suggestionAction } = requests()
      const rendered = render({ suggestionAction })
      const { ghost, input, type } = rendered
      type('a')
      await wait(300)
      input.setSelectionRange(0, 0)
      document.dispatchEvent(new Event('selectionchange'))
      await wait(0)
      expect(calls[0]!.signal.aborted).toBe(true)
      calls[0]!.resolve(' world')
      input.setSelectionRange(1, 1)
      await wait(0)
      expect(ghost.textContent).toBe('')

      type('b')
      await wait(300)
      input.blur()
      expect(calls[1]!.signal.aborted).toBe(true)

      input.focus()
      type('c')
      await wait(300)
      rendered.unmount()
      expect(calls[2]!.signal.aborted).toBe(true)
    })

    it('shows and says nothing when it fails, warns in development, and asks again', async () => {
      const { calls, suggestionAction } = requests()
      const { element, ghost, status, type } = render({ suggestionAction })
      type('a')
      await wait(300)
      calls[0]!.reject(new Error('HTTP 500'))
      await wait(2000)
      expect(ghost.textContent).toBe('')
      expect(status.textContent).toBe('')
      expect(element.hasAttribute('data-pending')).toBe(false)
      expect(warnings.join()).toContain('HTTP 500')
      type('b')
      await wait(300)
      expect(calls).toHaveLength(2)
    })

    it('does not warn when an aborted one rejects', async () => {
      const { calls, suggestionAction } = requests()
      const { type } = render({ suggestionAction })
      type('a')
      await wait(300)
      type('b')
      calls[0]!.reject(new Error('aborted'))
      await wait(0)
      expect(warnings).toEqual([])
    })

    it('does not read a password, and stops when the field becomes one', async () => {
      const { calls, suggestionAction } = requests()
      const { element, ghost, input, type } = render({ suggestionAction }, { tag: 'input' })
      type('hel')
      await wait(300)
      input.setAttribute('type', 'password')
      await wait(0)
      expect(calls[0]!.signal.aborted).toBe(true)
      type('lo')
      await wait(1000)
      expect(calls).toHaveLength(1)
      input.setAttribute('type', 'text')
      type('!')
      await wait(300)
      calls[1]!.resolve(' world')
      await wait(0)
      expect(ghost.textContent).toBe(' world')
      input.setAttribute('type', 'password')
      await wait(0)
      expect(element.hasAttribute('data-suggestion')).toBe(false)
      expect(press(input, 'Tab').defaultPrevented).toBe(false)
    })

    it('goes on with a new `suggestionAction`, and is aborted when it is removed', async () => {
      const { calls, suggestionAction } = requests()
      const { ghost, root, type } = render({ suggestionAction })
      type('a')
      await wait(300)
      root.update({ suggestionAction: () => ' other' } as never)
      await wait(0)
      expect(calls[0]!.signal.aborted).toBe(false)
      root.update({} as never)
      await wait(0)
      expect(calls[0]!.signal.aborted).toBe(true)
      calls[0]!.resolve(' world')
      await wait(0)
      expect(ghost.textContent).toBe('')
    })

    it('clears the suggestion it was to replace when it fails', async () => {
      const { calls, suggestionAction } = requests()
      const actionsRef: { current: any } = { current: null }
      const { ghost, input, type } = render({ actionsRef, suggestionAction })
      type('hello')
      await wait(300)
      calls[0]!.resolve(' world')
      await wait(0)
      actionsRef.current.request()
      expect(ghost.textContent).toBe(' world')
      calls[1]!.reject(new Error('HTTP 500'))
      await wait(0)
      expect(ghost.textContent).toBe('')
      expect(press(input, 'Tab').defaultPrevented).toBe(false)
    })

    it('runs at once with `actionsRef.request()`, without typing', async () => {
      const actionsRef: { current: any } = { current: null }
      const { ghost } = render({ actionsRef, suggestionAction: () => ' world' }, { value: 'hello' })
      expect(ghost.textContent).toBe('')
      actionsRef.current.request()
      expect(ghost.textContent).toBe(' world')
    })
  })

  describe('the suggestion', () => {
    it('stays while its next characters are typed, without another request', async () => {
      const suggestionAction = vi.fn(() => 'lo world')
      const onSuggestionChange = vi.fn()
      const { ghost, type } = render({ suggestionAction, onSuggestionChange })
      type('hel')
      await wait(300)
      type('l')
      expect(ghost.textContent).toBe('o world')
      expect(onSuggestionChange.mock.lastCall![0]).toBe('o world')
      expect(onSuggestionChange.mock.lastCall![1].reason).toBe('input-change')
      await wait(1000)
      expect(suggestionAction).toHaveBeenCalledTimes(1)
    })

    it('goes with any other edit, and another is asked for', async () => {
      const { ghost, type } = await shown()
      type('?')
      expect(ghost.textContent).toBe('')
      await wait(300)
      expect(ghost.textContent).toBe(' world')
    })

    it('is asked for again once it is typed to its end', async () => {
      const suggestionAction = vi.fn(() => 'lo')
      const { ghost, type } = render({ suggestionAction })
      type('hel')
      await wait(300)
      type('lo')
      expect(ghost.textContent).toBe('')
      await wait(300)
      expect(suggestionAction).toHaveBeenCalledTimes(2)
    })

    it.each([
      {
        name: 'the caret moves',
        reason: 'none',
        act: ({ input }: ReturnType<typeof render>) => {
          input.setSelectionRange(1, 1)
          document.dispatchEvent(new Event('selectionchange'))
        },
      },
      {
        name: 'the field loses focus',
        reason: 'focus-out',
        act: ({ input }: ReturnType<typeof render>) => input.blur(),
      },
      {
        name: 'the form is submitted',
        reason: 'form-submit',
        act: ({ form }: ReturnType<typeof render>) => form.requestSubmit(),
      },
      {
        name: 'the form is reset',
        reason: 'form-reset',
        act: ({ form }: ReturnType<typeof render>) => form.reset(),
      },
    ])('goes when $name', async ({ reason, act }) => {
      const onSuggestionChange = vi.fn()
      const rendered = await shown({ onSuggestionChange }, { form: true })
      act(rendered)
      await wait(0)
      expect(rendered.ghost.textContent).toBe('')
      expect(onSuggestionChange.mock.lastCall![0]).toBe('')
      expect(onSuggestionChange.mock.lastCall![1].reason).toBe(reason)
    })

    it('goes when a value is written from script before a key', async () => {
      const { input } = await shown()
      input.value = 'other'
      expect(press(input, 'Tab').defaultPrevented).toBe(false)
      expect(input.value).toBe('other')
    })

    it('hides behind a popup that opens and with `disabled`', async () => {
      const suggestionAction = () => ' world'
      const { element, input, root } = await shown({ suggestionAction })
      input.setAttribute('aria-expanded', 'true')
      await wait(0)
      expect(element.hasAttribute('data-suggestion')).toBe(false)
      input.setAttribute('aria-expanded', 'false')
      await wait(0)
      expect(element.hasAttribute('data-suggestion')).toBe(true)
      root.update({ suggestionAction, disabled: true } as never)
      await wait(0)
      expect(element.hasAttribute('data-suggestion')).toBe(false)
    })

    it('is cut to the room under `maxlength`', async () => {
      const { ghost, input, type } = render({ suggestionAction: () => ' world' }, { maxLength: 8 })
      type('hello')
      await wait(300)
      expect(ghost.textContent).toBe(' wo')
      press(input, 'Tab')
      expect(input.value).toBe('hello wo')
    })

    it('is cut again when `maxlength` changes', async () => {
      const onAccept = vi.fn()
      const { ghost, input } = await shown({ onAccept })
      input.maxLength = 8
      await wait(0)
      expect(ghost.textContent).toBe(' wo')
      input.maxLength = 7
      press(input, 'Tab')
      expect(onAccept.mock.calls.map(([text]) => text)).toEqual([' w'])
      expect(input.value).toBe('hello w')
    })

    it('is nothing when only spaces are left of it', async () => {
      const onAccept = vi.fn()
      const spaces = render({ onAccept, suggestionAction: () => '  ' })
      spaces.type('hello')
      await wait(300)
      expect(spaces.element.hasAttribute('data-suggestion')).toBe(false)
      expect(press(spaces.input, 'Tab').defaultPrevented).toBe(false)
      const word = render({ suggestionAction: () => ' world ' })
      word.type('hello')
      await wait(300)
      press(word.input, 'ArrowRight', { ctrlKey: true })
      expect(word.input.value).toBe('hello world')
      expect(word.element.hasAttribute('data-suggestion')).toBe(false)
      const typed = render({ suggestionAction: () => 'lo ' })
      typed.type('hel')
      await wait(300)
      typed.type('lo')
      expect(typed.element.hasAttribute('data-suggestion')).toBe(false)
    })

    it('stays when the same field is bound again, and goes with another field', async () => {
      const onSuggestionChange = vi.fn()
      const { ghost, input, rebind } = await shown({ onSuggestionChange })
      rebind()
      expect(ghost.textContent).toBe(' world')
      const next = document.createElement('textarea')
      next.value = 'other'
      rebind(next)
      next.focus()
      next.setSelectionRange(5, 5)
      await wait(0)
      expect(input.isConnected).toBe(false)
      expect(ghost.textContent).toBe('')
      expect(onSuggestionChange.mock.lastCall![0]).toBe('')
      expect(press(next, 'Tab').defaultPrevented).toBe(false)
    })

    it('waits for the caret to come to the end of the text when it was given before', async () => {
      const { ghost, input } = renderInlineCompletion(
        s,
        { defaultSuggestion: ' world' },
        { value: 'hello' },
      )
      const move = async (caret: number) => {
        input.setSelectionRange(caret, caret)
        document.dispatchEvent(new Event('selectionchange'))
        await wait(0)
      }
      input.setSelectionRange(5, 5)
      input.focus()
      await move(2)
      expect(ghost.textContent).toBe('')
      input.blur()
      input.focus()
      await move(5)
      expect(ghost.textContent).toBe(' world')
      await move(2)
      await move(5)
      expect(ghost.textContent).toBe('')
    })

    it('goes when the value is written from script while the field has no focus', async () => {
      const { ghost, input } = renderInlineCompletion(
        s,
        { defaultSuggestion: ' world' },
        { value: 'hello' },
      )
      await wait(0)
      input.value = 'other'
      input.focus()
      input.setSelectionRange(5, 5)
      await wait(0)
      expect(ghost.textContent).toBe('')
    })

    it("shows the app's own as it streams, and reports what is left", async () => {
      const onSuggestionChange = vi.fn()
      const { ghost, root, type } = render({ suggestion: '', onSuggestionChange })
      const give = async (suggestion: string) => {
        root.update({ suggestion, onSuggestionChange } as never)
        await wait(0)
      }
      type('hello')
      await give(' wor')
      expect(ghost.textContent).toBe(' wor')
      await give(' world')
      expect(ghost.textContent).toBe(' world')
      expect(onSuggestionChange).not.toHaveBeenCalled()
      type(' ')
      expect(onSuggestionChange.mock.lastCall![0]).toBe('world')
      await give('world')
      expect(ghost.textContent).toBe('world')
    })

    it("keeps the app's own hidden after a dismissal until more is typed", async () => {
      const { ghost, input, root, type } = render({ suggestion: '' })
      const give = async (suggestion: string) => {
        root.update({ suggestion } as never)
        await wait(0)
      }
      type('hello')
      await give(' wor')
      press(input, 'Escape')
      await give(' world')
      expect(ghost.textContent).toBe('')
      type(' ')
      expect(ghost.textContent).toBe('world')
    })

    it('waits for the app when `suggestion` is controlled', async () => {
      const onSuggestionChange = vi.fn()
      const { ghost, type } = render({
        suggestion: '',
        onSuggestionChange,
        suggestionAction: () => ' world',
      })
      type('hello')
      await wait(300)
      expect(onSuggestionChange.mock.lastCall![0]).toBe(' world')
      expect(ghost.textContent).toBe('')
    })
  })

  describe('the keys', () => {
    it('accept with Tab once, keep focus, and leave the next Tab alone', async () => {
      const onAccept = vi.fn()
      const suggestionAction = vi.fn(() => ' world')
      const { ghost, input } = await shown({ onAccept, suggestionAction })
      const inputs: string[] = []
      input.addEventListener('input', () => inputs.push(input.value))
      expect(press(input, 'Tab').defaultPrevented).toBe(true)
      expect(input.value).toBe('hello world')
      expect(input.selectionStart).toBe(11)
      expect(inputs).toEqual(['hello world'])
      expect(document.activeElement).toBe(input)
      expect(ghost.textContent).toBe('')
      expect(onAccept).toHaveBeenCalledTimes(1)
      expect(onAccept.mock.calls[0]![0]).toBe(' world')
      expect(onAccept.mock.calls[0]![1]).toMatchObject({ reason: 'keyboard', unit: 'all' })
      await wait(1000)
      expect(suggestionAction).toHaveBeenCalledTimes(1)
      expect(press(input, 'Tab').defaultPrevented).toBe(false)
    })

    it('leave Shift+Tab, Enter and a Tab without a suggestion to the field', async () => {
      const { input, type } = await shown()
      expect(press(input, 'Tab', { shiftKey: true }).defaultPrevented).toBe(false)
      expect(press(input, 'Enter').defaultPrevented).toBe(false)
      expect(input.value).toBe('hello')
      type('?')
      expect(press(input, 'Tab').defaultPrevented).toBe(false)
    })

    it.each([
      { dir: 'ltr', forward: 'ArrowRight', back: 'ArrowLeft' },
      { dir: 'rtl', forward: 'ArrowLeft', back: 'ArrowRight' },
    ])('accept with $forward in $dir', async ({ dir, forward, back }) => {
      const { input } = await shown({}, { css: `direction:${dir}` })
      expect(press(input, back).defaultPrevented).toBe(false)
      expect(input.value).toBe('hello')
      expect(press(input, forward).defaultPrevented).toBe(true)
      expect(input.value).toBe('hello world')
    })

    it('accept word by word until nothing is left', async () => {
      const onAccept = vi.fn()
      const { ghost, input } = await shown({ suggestionAction: () => ' world', onAccept })
      input.value = ''
      input.dispatchEvent(new InputEvent('input', { inputType: 'deleteContentBackward' }))
      expect(ghost.textContent).toBe('')

      const next = await shown({ onAccept })
      const word = () => press(next.input, 'ArrowRight', { ctrlKey: true })
      next.edit('hello', 'insertText')
      await wait(300)
      expect(word().defaultPrevented).toBe(true)
      expect(next.input.value).toBe('hello world')
      expect(onAccept.mock.lastCall![1].unit).toBe('word')
      expect(word().defaultPrevented).toBe(false)
    })

    it('keep the rest after a word', async () => {
      const suggestionAction = vi.fn(() => ' big world')
      const { ghost, input, type } = render({ suggestionAction })
      type('hello')
      await wait(300)
      press(input, 'ArrowRight', { ctrlKey: true })
      expect(input.value).toBe('hello big')
      expect(ghost.textContent).toBe(' world')
      await wait(1000)
      expect(suggestionAction).toHaveBeenCalledTimes(1)
      press(input, 'Tab')
      expect(input.value).toBe('hello big world')
    })

    it('dismiss with Escape before what is around the field sees it, once', async () => {
      const onDismiss = vi.fn()
      const suggestionAction = vi.fn(() => ' world')
      const { ghost, input, type } = await shown({ onDismiss, suggestionAction })
      const outside = vi.fn()
      document.addEventListener('keydown', outside)
      cleanups.push(() => document.removeEventListener('keydown', outside))
      expect(press(input, 'Escape').defaultPrevented).toBe(true)
      expect(outside).not.toHaveBeenCalled()
      expect(ghost.textContent).toBe('')
      expect(input.value).toBe('hello')
      expect(onDismiss.mock.calls.map(([details]) => details.reason)).toEqual(['escape-key'])
      expect(press(input, 'Escape').defaultPrevented).toBe(false)
      expect(outside).toHaveBeenCalledTimes(1)
      await wait(1000)
      expect(suggestionAction).toHaveBeenCalledTimes(1)
      type('!')
      await wait(300)
      expect(suggestionAction).toHaveBeenCalledTimes(2)
    })

    it('leave a key another handler took', async () => {
      const { input } = await shown()
      input.addEventListener('keydown', (event) => event.preventDefault(), { capture: true })
      press(input, 'Tab')
      expect(input.value).toBe('hello')
    })

    it('change nothing when `onAccept` or `onDismiss` cancels, and Tab moves focus', async () => {
      const cancel = (details: { cancel(): void }) => details.cancel()
      const { ghost, input } = await shown({
        onAccept: (_: string, details: { cancel(): void }) => cancel(details),
        onDismiss: cancel,
      })
      expect(press(input, 'Tab').defaultPrevented).toBe(false)
      press(input, 'Escape')
      expect(input.value).toBe('hello')
      expect(ghost.textContent).toBe(' world')
    })
  })

  describe('an input method', () => {
    const compose = (input: HTMLTextAreaElement, type: string) =>
      input.dispatchEvent(new CompositionEvent(type, { bubbles: true }))

    it('hides the suggestion, aborts, and asks again once it ends', async () => {
      const { calls, suggestionAction } = requests()
      const { edit, ghost, input, type } = render({ suggestionAction })
      type('a')
      await wait(300)
      compose(input, 'compositionstart')
      expect(calls[0]!.signal.aborted).toBe(true)
      edit('aに', 'insertCompositionText')
      await wait(1000)
      expect(calls).toHaveLength(1)
      compose(input, 'compositionend')
      await wait(300)
      expect(calls.map((call) => call.value)).toEqual(['a', 'aに'])
      calls[1]!.resolve('ほん')
      await wait(0)
      expect(ghost.textContent).toBe('ほん')
      compose(input, 'compositionstart')
      expect(ghost.textContent).toBe('')
    })

    it('asks for nothing after a composition that changed nothing', async () => {
      const suggestionAction = vi.fn(() => 'ほん')
      const { input } = render({ suggestionAction }, { value: 'に' })
      compose(input, 'compositionstart')
      compose(input, 'compositionend')
      await wait(1000)
      expect(suggestionAction).not.toHaveBeenCalled()
    })

    it.each(['Tab', 'Escape'])('keeps a composing %s, also after Safari ended it', async (key) => {
      const { input } = await shown()
      expect(press(input, key, { isComposing: true }).defaultPrevented).toBe(false)
      expect(press(input, key, { keyCode: 229 }).defaultPrevented).toBe(false)
      expect(input.value).toBe('hello')
      expect(press(input, key).defaultPrevented).toBe(true)
    })
  })

  describe('the Accept', () => {
    it('accepts on a click with focus kept in the field, and says so', async () => {
      const onAccept = vi.fn()
      const { accept, input, status } = await shown({ onAccept })
      const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
      expect(accept.dispatchEvent(down)).toBe(false)
      accept.click()
      expect(input.value).toBe('hello world')
      expect(document.activeElement).toBe(input)
      expect(accept.hidden).toBe(true)
      expect(status.textContent).toBe('Accepted')
      expect(onAccept.mock.calls[0]![1]).toMatchObject({ reason: 'accept-press', trigger: accept })
    })

    it('keeps the suggestion when focus goes to it, and ends it when focus goes on', async () => {
      const { accept, ghost, input } = await shown()
      accept.focus()
      expect(document.activeElement).toBe(accept)
      expect(ghost.textContent).toBe(' world')
      accept.blur()
      expect(ghost.textContent).toBe('')
      expect(input.value).toBe('hello')
    })
  })

  describe('the announcement', () => {
    it('waits, names the keys the first time only, and is not repeated', async () => {
      const { status, type } = await shown()
      await wait(999)
      expect(status.textContent).toBe('')
      await wait(1)
      expect(status.textContent).toBe('Suggestion: world. Press Tab to accept, Escape to dismiss.')
      type('?')
      expect(status.textContent).toBe('')
      await wait(1300)
      expect(status.textContent).toBe('Suggestion: world')
    })

    it('is dropped by typing, also of the suggestion itself, and by an accept', async () => {
      const typed = await shown()
      await wait(500)
      typed.type(' ')
      expect(typed.ghost.textContent).toBe('world')
      await wait(5000)
      expect(typed.status.textContent).toBe('')
      const accepted = await shown()
      press(accepted.input, 'Tab')
      await wait(5000)
      expect(accepted.status.textContent).toBe('')
    })

    it('follows `announceDelay` and stays silent for an empty label', async () => {
      const soon = await shown({ announceDelay: 10 })
      await wait(10)
      expect(soon.status.textContent).toContain('world')
      const silent = await shown({ labels: { suggestion: '' } })
      await wait(5000)
      expect(silent.status.textContent).toBe('')
    })
  })

  describe('actionsRef', () => {
    it('accepts and dismisses, and is cleared with the Root', async () => {
      const actionsRef: { current: any } = { current: null }
      const rendered = await shown({ actionsRef, suggestionAction: () => ' world' })
      actionsRef.current.accept('word')
      expect(rendered.input.value).toBe('hello world')
      rendered.type('!')
      await wait(300)
      expect(rendered.ghost.textContent).toBe(' world')
      actionsRef.current.dismiss()
      expect(rendered.ghost.textContent).toBe('')
      expect(rendered.input.value).toBe('hello world!')
      rendered.unmount()
      expect(actionsRef.current).toBe(null)
    })
  })

  describe('a single line', () => {
    it('is an input without rows, which warns about nothing', async () => {
      const { ghost, input, type } = render(
        { suggestionAction: () => ' world\nand more' },
        { tag: 'input' },
      )
      expect(input.hasAttribute('rows')).toBe(false)
      type('hello')
      await wait(300)
      expect(ghost.textContent).toBe(' world')
      press(input, 'Tab')
      expect(input.value).toBe('hello world')
      expect(warnings).toEqual([])
    })
  })

  describe('around a PromptInput', () => {
    it('suggests in its Input, and Enter sends the typed text only', async () => {
      const onSubmit = vi.fn()
      const { element, ghost, input } = await shown({}, { prompt: { onSubmit } })
      expect(input.getAttribute('data-suggestion')).toBe('')
      expect(input.getAttribute('writingsuggestions')).toBe('false')
      press(input, 'Enter')
      expect(onSubmit.mock.calls[0]![0].text).toBe('hello')
      expect(input.value).toBe('')
      expect(ghost.textContent).toBe('')
      await wait(1000)
      expect(element.hasAttribute('data-suggestion')).toBe(false)
    })

    it('sends what was accepted', async () => {
      const onSubmit = vi.fn()
      const { input } = await shown({}, { prompt: { onSubmit } })
      press(input, 'Tab')
      press(input, 'Enter')
      expect(onSubmit.mock.calls[0]![0].text).toBe('hello world')
    })

    it('dismisses with the first Escape and stops the reply with the second', async () => {
      const onStop = vi.fn()
      const { input } = await shown(
        {},
        { prompt: { onStop, status: 'streaming', stopOnEscape: true } },
      )
      press(input, 'Escape')
      expect(onStop).not.toHaveBeenCalled()
      press(input, 'Escape')
      expect(onStop).toHaveBeenCalledTimes(1)
    })
  })
})
