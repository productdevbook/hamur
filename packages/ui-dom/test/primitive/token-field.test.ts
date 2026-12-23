// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { TokenFieldActions, TokenFieldValue } from '@hamur/ui-core'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

const flush = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms))
const text = (value: string) => ({ type: 'text' as const, text: value })
const ann = { type: 'token' as const, text: 'Ann', kind: 'person', value: 1 }
const CLIPBOARD = 'application/x-hamur-token-field'

class Data {
  files: unknown[] = []
  dropEffect = 'none'
  private readonly data = new Map<string, string>()
  constructor(entries: Record<string, string> = {}) {
    for (const [type, value] of Object.entries(entries)) this.data.set(type, value)
  }
  getData = (type: string) => this.data.get(type) ?? ''
  setData = (type: string, value: string) => void this.data.set(type, value)
}

function send(element: HTMLElement, type: string, given: Record<string, unknown> = {}) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  for (const [name, value] of Object.entries(given)) Object.defineProperty(event, name, { value })
  element.dispatchEvent(event)
  return event
}

/** The first commit of a Root, which a renderer runs once its parts are bound. */
const commit = (instance: { api: unknown }) => (instance.api as { commit(): void }).commit()

function select(element: HTMLElement, from: [Node, number], to = from) {
  element.focus()
  document.getSelection()!.setBaseAndExtent(...from, ...to)
}
const selectAll = (element: HTMLElement) =>
  select(element, [element, 0], [element, element.childNodes.length])

/** Types as a browser does: `beforeinput`, the text at the caret unless prevented, `input`. */
function type(element: HTMLElement, value: string) {
  element.focus()
  for (const data of value) {
    if (send(element, 'beforeinput', { inputType: 'insertText', data }).defaultPrevented) continue
    const selection = document.getSelection()!
    let node = selection.focusNode as Text
    let offset = selection.focusOffset
    if (node.nodeType !== 3) {
      node = document.createTextNode('')
      element.append(node)
      offset = 0
    }
    node.insertData(offset, data)
    selection.collapse(node, offset + 1)
    send(element, 'input', { inputType: 'insertText', data })
  }
}

describe('tokenFieldPrimitive in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let tokenField: typeof import('../../src/token-field')
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    tokenField = await import('../../src/token-field')
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const setup = async (options: Record<string, unknown> = {}, container?: () => Element) => {
    const onValueChange = vi.fn()
    const actionsRef: { current: TokenFieldActions | null } = { current: null }
    const instance = k.kernel.createInstance(tokenField.tokenFieldPrimitive, {
      host: k.testHost.host(),
      options: { onValueChange, actionsRef, ...options },
    })
    const part = (slot: string, tag: string, props: Record<string, unknown> = {}) => {
      const mounted = mount(instance as never, slot, { tag, props, container })
      unmounts.push(mounted.unmount)
      return mounted.element as HTMLElement
    }
    const input = part('input', 'div', { 'aria-label': 'Message' })
    input.setAttribute('aria-label', 'Message')
    const hidden = part('hiddenInput', 'textarea') as HTMLTextAreaElement
    const status = part('status', 'div')
    const tokenStatus = part('tokenStatus', 'div')
    commit(instance)
    await flush()
    const value = () =>
      tokenField.getTokenFieldRootState(instance.state as never, instance.options as never).value
    const press = (item: unknown) =>
      tokenField.tokenFieldKind.aria(instance.state as never, instance.options as never)
        .onItemPress!(item, new MouseEvent('click'))
    return { instance, input, hidden, status, tokenStatus, onValueChange, value, press, actionsRef }
  }
  const isOpen = (instance: { state: unknown }) => (instance.state as { open: boolean }).open

  describe('the Input', () => {
    it('is a textbox without items, and a combobox with them', async () => {
      const plain = await setup({ placeholder: 'Write' })
      expect(plain.input.getAttribute('role')).toBe('textbox')
      expect(plain.input.hasAttribute('aria-haspopup')).toBe(false)
      expect(plain.input.getAttribute('aria-placeholder')).toBe('Write')
      const field = await setup({ items: ['Alice'] })
      expect(field.input.getAttribute('role')).toBe('combobox')
      expect(field.input.getAttribute('aria-expanded')).toBe('false')
    })

    it('cannot be edited while read-only or disabled, and only a disabled one leaves the tab order', async () => {
      const editable = await setup()
      expect(editable.input.getAttribute('contenteditable')).not.toBe('false')
      const readOnly = await setup({ readOnly: true })
      expect(readOnly.input.getAttribute('contenteditable')).toBe('false')
      expect(readOnly.input.getAttribute('aria-readonly')).toBe('true')
      expect(readOnly.input.getAttribute('tabindex')).toBe('0')
      const disabled = await setup({ disabled: true })
      expect(disabled.input.getAttribute('aria-disabled')).toBe('true')
      expect(disabled.input.hasAttribute('tabindex')).toBe(false)
    })

    it('says whether it is empty', async () => {
      const { input } = await setup()
      expect(input.hasAttribute('data-empty')).toBe(true)
      type(input, 'a')
      expect(input.hasAttribute('data-empty')).toBe(false)
    })

    it('renders tokens as elements that are not edited, with the props of the app', async () => {
      const { input } = await setup({
        defaultValue: [ann],
        getTokenProps: () => ({ className: 'tag', 'data-color': 'red', onclick: 'x' }),
      })
      const token = input.querySelector('[data-token]')!
      expect(token.textContent).toBe('Ann')
      expect(token.getAttribute('contenteditable')).toBe('false')
      expect(token.getAttribute('data-kind')).toBe('person')
      expect(token.className).toBe('tag')
      expect(token.getAttribute('data-color')).toBe('red')
      expect(token.hasAttribute('onclick')).toBe(false)
    })

    it('escapes the text and the props in its HTML', () => {
      const html = tokenField.getTokenFieldHTML(
        [text('<i>'), { type: 'token', text: '<b>', kind: '"><img>' }],
        () => ({ class: '"x' }),
      )
      const host = document.createElement('div')
      host.innerHTML = html
      expect(host.querySelector('i, b, img')).toBeNull()
      expect(host.querySelector('span')!.className).toBe('"x')
      expect(host.textContent!.replaceAll('\u200b', '')).toBe('<i><b>')
      expect(tokenField.getTokenFieldHTML([])).toBe('')
    })

    it('takes over the nodes of the server', async () => {
      const value: TokenFieldValue = [text('hi '), ann]
      const instance = k.kernel.createInstance(tokenField.tokenFieldPrimitive, {
        host: k.testHost.host(),
        options: { defaultValue: value },
      })
      const host = document.createElement('div')
      host.setAttribute('aria-label', 'Message')
      host.innerHTML = tokenField.getTokenFieldHTML(value)
      document.body.append(host)
      const token = host.querySelector('span')
      const { bindPart } = await import('../../src/primitive')
      const unbind = bindPart(instance as never, 'input', host, {})
      commit(instance)
      expect(host.querySelector('span')).toBe(token)
      expect(host.querySelectorAll('span')).toHaveLength(1)
      expect(host.textContent!.replaceAll('\u200b', '')).toBe('hi Ann')
      unbind?.()
    })

    it.each([
      { name: 'no name', label: null, method: 'warn' as const, message: 'no accessible name' },
      {
        name: 'a trigger of two characters',
        label: 'x',
        method: 'error' as const,
        message: 'TokenField.Root got the trigger "ab"',
      },
    ])('warns about $name', async ({ label, method, message }) => {
      const spy = vi.spyOn(console, method).mockImplementation(() => {})
      const instance = k.kernel.createInstance(tokenField.tokenFieldPrimitive, {
        host: k.testHost.host(),
        options: { trigger: ['ab'] },
      })
      if (label === null) {
        const mounted = mount(instance as never, 'input', { tag: 'div' })
        unmounts.push(mounted.unmount)
        vi.spyOn(console, 'error').mockImplementation(() => {})
      } else {
        const host = document.createElement('div')
        host.setAttribute('aria-label', label)
        document.body.append(host)
        const { bindPart } = await import('../../src/primitive')
        const unbind = bindPart(instance as never, 'input', host, {})
        unmounts.push(() => unbind?.())
      }
      commit(instance)
      expect(spy.mock.calls.map(([first]) => first).join()).toContain(message)
    })
  })

  describe('editing', () => {
    it('reports typed text beside a token and keeps the token element', async () => {
      const { input, onValueChange, value } = await setup({ defaultValue: [ann] })
      const token = input.querySelector('[data-token]')
      select(input, [input, input.childNodes.length])
      type(input, 'ok')
      expect(value()).toEqual([ann, text('ok')])
      expect(onValueChange.mock.lastCall![1].reason).toBe('input-change')
      expect(input.querySelector('[data-token]')).toBe(token)
    })

    it('puts the content back when a change is canceled', async () => {
      const { input, value } = await setup({
        defaultValue: [text('a')],
        onValueChange: (_: unknown, details: { cancel(): void }) => details.cancel(),
      })
      select(input, [input.firstChild!, 1])
      type(input, 'b')
      expect(input.textContent).toBe('a')
      expect(value()).toEqual([text('a')])
    })

    it('takes back what a controlled value does not accept', async () => {
      const { input, onValueChange } = await setup({ value: [text('a')] })
      select(input, [input.firstChild!, 1])
      type(input, 'b')
      expect(onValueChange.mock.lastCall![0]).toEqual([text('ab')])
      expect(input.textContent).toBe('ab')
      await flush(60)
      expect(input.textContent).toBe('a')
    })

    it('shows a controlled value the app replaced, and forgets the history', async () => {
      const { instance, input, onValueChange } = await setup({ value: [text('a')] })
      instance.update({ onValueChange, value: [text('b'), ann] } as never)
      instance.settle()
      expect(input.textContent!.replaceAll('\u200b', '')).toBe('bAnn')
      send(input, 'beforeinput', { inputType: 'historyUndo' })
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('removes a token whole and says so', async () => {
      const { input, value, status } = await setup({ defaultValue: [text('a'), ann] })
      select(input, [input, input.childNodes.length])
      const event = send(input, 'beforeinput', { inputType: 'deleteContentBackward' })
      expect(event.defaultPrevented).toBe(true)
      expect(value()).toEqual([text('a')])
      expect(status.textContent).toBe('Ann removed')
    })

    it('leaves a deletion inside a text to the browser', async () => {
      const { input } = await setup({ defaultValue: [text('ab'), ann] })
      select(input, [input.firstChild!, 2])
      const event = send(input, 'beforeinput', { inputType: 'deleteContentBackward' })
      expect(event.defaultPrevented).toBe(false)
    })

    it('undoes and redoes with the keyboard', async () => {
      const { input, value } = await setup()
      type(input, 'ab')
      expect(value()).toEqual([text('ab')])
      const undo = send(input, 'keydown', { key: 'z', ctrlKey: true })
      expect(undo.defaultPrevented).toBe(true)
      expect(value()).toEqual([])
      expect(input.textContent).toBe('')
      send(input, 'keydown', { key: 'z', ctrlKey: true, shiftKey: true })
      expect(value()).toEqual([text('ab')])
    })

    it('makes a token of the text before a typed space, as a step of its own', async () => {
      const { input, value, onValueChange } = await setup({
        tokenize: (given: string) => (given === '#a' ? [{ type: 'token', text: '#a' }] : null),
      })
      type(input, '#a')
      onValueChange.mockClear()
      type(input, ' ')
      expect(value()).toEqual([{ type: 'token', text: '#a' }, text(' ')])
      expect(onValueChange).toHaveBeenCalledTimes(1)
      send(input, 'beforeinput', { inputType: 'historyUndo' })
      expect(value()).toEqual([text('#a ')])
    })

    it('writes nothing while composing, and reports the text', async () => {
      const { instance, input, value } = await setup({ defaultValue: [ann] })
      const node = input.lastChild as Text
      select(input, [node, 1])
      send(input, 'compositionstart')
      node.insertData(1, 'に')
      document.getSelection()!.collapse(node, 2)
      send(input, 'input', { inputType: 'insertCompositionText', data: 'に', isComposing: true })
      expect(value()).toEqual([ann, text('に')])
      expect((instance.state as unknown as { composing: boolean }).composing).toBe(true)
      expect(node.data).toBe('\u200bに')
      send(input, 'compositionend')
      expect(input.lastChild).toBe(node)
      expect(node.data).toBe('に')
      expect((instance.state as unknown as { composing: boolean }).composing).toBe(false)
    })
  })

  describe('Enter', () => {
    const enter = (input: HTMLElement) =>
      send(input, 'beforeinput', { inputType: 'insertParagraph' })

    it('breaks the line when multiline', async () => {
      const { input, value } = await setup({ multiline: true, defaultValue: [text('a')] })
      select(input, [input.firstChild!, 1])
      enter(input)
      expect(value()).toEqual([text('a\n')])
      type(input, 'b')
      expect(value()).toEqual([text('a\nb')])
    })

    it('submits when `onSubmit` is given, and Shift+Enter breaks the line', async () => {
      const onSubmit = vi.fn()
      const { input, value } = await setup({ multiline: true, onSubmit, defaultValue: [text('a')] })
      select(input, [input.firstChild!, 1])
      send(input, 'keydown', { key: 'Enter' })
      enter(input)
      expect(onSubmit.mock.lastCall![0]).toEqual([text('a')])
      expect(value()).toEqual([text('a')])
      send(input, 'keydown', { key: 'Enter', shiftKey: true })
      enter(input)
      expect(onSubmit).toHaveBeenCalledTimes(1)
      expect(value()).toEqual([text('a\n')])
    })

    it('presses the submit button of the form on one line', async () => {
      document.body.innerHTML = '<form><button></button></form>'
      const form = document.querySelector('form')!
      const click = vi.fn((event: Event) => event.preventDefault())
      form.querySelector('button')!.addEventListener('click', click)
      const { input } = await setup({}, () => form)
      input.focus()
      enter(input)
      expect(click).toHaveBeenCalledTimes(1)
    })
  })

  describe('the clipboard', () => {
    it('copies the segments beside the plain text, and pastes them back', async () => {
      const { input, value, onValueChange } = await setup({ defaultValue: [text('a '), ann] })
      selectAll(input)
      const data = new Data()
      send(input, 'copy', { clipboardData: data })
      expect(data.getData('text/plain')).toBe('a Ann')
      select(input, [input.firstChild!, 0])
      send(input, 'paste', { clipboardData: data })
      expect(value()).toEqual([text('a '), ann, text('a '), ann])
      expect(onValueChange.mock.lastCall![1].reason).toBe('input-paste')
    })

    it('cuts the selection', async () => {
      const { input, value, status } = await setup({ defaultValue: [text('a '), ann] })
      selectAll(input)
      send(input, 'cut', { clipboardData: new Data() })
      expect(value()).toEqual([])
      expect(status.textContent).toBe('Ann removed')
    })

    it('pastes markup as text, and a bad segment list as its plain text', async () => {
      const { input, value } = await setup()
      input.focus()
      const data = new Data({ 'text/plain': '<b>x</b>\ny', [CLIPBOARD]: '[{"type":"x"}]' })
      send(input, 'paste', { clipboardData: data })
      expect(value()).toEqual([text('<b>x</b> y')])
      expect(input.querySelector('b')).toBeNull()
    })

    it('pastes nothing while read-only, and still copies', async () => {
      const { input, value } = await setup({ readOnly: true, defaultValue: [ann] })
      selectAll(input)
      const data = new Data({ 'text/plain': 'x' })
      send(input, 'paste', { clipboardData: data })
      expect(value()).toEqual([ann])
      send(input, 'cut', { clipboardData: data })
      expect(value()).toEqual([ann])
      expect(data.getData('text/plain')).toBe('Ann')
    })

    it('leaves dropped files to the app', async () => {
      const { input, onValueChange } = await setup()
      const data = new Data({ 'text/plain': 'x' })
      data.files = [{}]
      const event = send(input, 'drop', { dataTransfer: data, clientX: 0, clientY: 0 })
      expect(event.defaultPrevented).toBe(true)
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('suggestions', () => {
    const items = ['Alice', 'Alan', 'Bob']

    it('opens at a trigger and inserts the item as a token', async () => {
      const onItemInsert = vi.fn()
      const { instance, input, value, status, press } = await setup({ items, onItemInsert })
      type(input, 'Hi @al')
      expect(isOpen(instance)).toBe(true)
      expect(instance.state).toMatchObject({
        query: { trigger: '@', text: 'al' },
        filterText: 'al',
      })
      press('Alice')
      const token = { type: 'token', text: 'Alice', value: 'Alice' }
      expect(value()).toEqual([text('Hi '), token, text(' ')])
      expect(onItemInsert.mock.lastCall![1]).toMatchObject({ trigger: '@', start: 3, end: 6 })
      expect(isOpen(instance)).toBe(false)
      expect(status.textContent).toBe('Alice inserted')
      send(input, 'beforeinput', { inputType: 'historyUndo' })
      expect(value()).toEqual([text('Hi @al')])
      expect(isOpen(instance)).toBe(false)
    })

    it('inserts nothing when the insertion is canceled', async () => {
      const { instance, input, value, press } = await setup({
        items,
        onItemInsert: (_: unknown, details: { cancel(): void }) => details.cancel(),
      })
      type(input, '@al')
      press('Alice')
      expect(value()).toEqual([text('@al')])
      expect(isOpen(instance)).toBe(false)
    })

    it('opens on any text when the trigger is null', async () => {
      const { instance, input, value, press } = await setup({
        items,
        trigger: null,
        insertSuffix: '',
        itemToToken: (item: string) => ({ text: item.toUpperCase() }),
      })
      type(input, 'bo')
      expect(isOpen(instance)).toBe(true)
      press('Bob')
      expect(value()).toEqual([{ type: 'token', text: 'BOB' }])
      type(input, 'a')
      expect(isOpen(instance)).toBe(true)
    })

    it('stays closed without items', async () => {
      const { instance, input } = await setup()
      type(input, '@al')
      expect(isOpen(instance)).toBe(false)
      expect((instance.state as unknown as { query: unknown }).query).toBeNull()
    })
  })

  describe('the form', () => {
    it('submits the plain text, or what `getFormValue` returns', async () => {
      const plain = await setup({ name: 'to', required: true, defaultValue: [text('a '), ann] })
      expect(plain.hidden.getAttribute('name')).toBe('to')
      expect(plain.hidden.getAttribute('value')).toBe('a Ann')
      expect(plain.hidden.hasAttribute('required')).toBe(true)
      const json = await setup({ defaultValue: [ann], getFormValue: JSON.stringify })
      expect(json.hidden.getAttribute('value')).toBe(JSON.stringify([ann]))
    })

    it('goes back to its default when the form resets', async () => {
      const form = document.createElement('form')
      document.body.append(form)
      const { input, value } = await setup({ defaultValue: [ann] }, () => form)
      select(input, [input, input.childNodes.length])
      type(input, 'x')
      expect(value()).toEqual([ann, text('x')])
      form.reset()
      await flush(5)
      expect(value()).toEqual([ann])
      expect(input.textContent!.replaceAll('\u200b', '')).toBe('Ann')
    })

    it('sends the focus of the form control to the Input', async () => {
      const { input, hidden } = await setup()
      hidden.focus()
      expect(document.activeElement).toBe(input)
    })
  })

  describe('the actions', () => {
    it('edits at the caret', async () => {
      const { actionsRef, value, onValueChange } = await setup({ items: ['Alice'] })
      actionsRef.current!.insertText('hi ')
      actionsRef.current!.insertToken({ text: 'Ann' })
      expect(value()).toEqual([text('hi '), { type: 'token', text: 'Ann' }])
      expect(onValueChange.mock.lastCall![1].reason).toBe('imperative-action')
      actionsRef.current!.undo()
      expect(value()).toEqual([text('hi ')])
      actionsRef.current!.redo()
      actionsRef.current!.clear()
      expect(value()).toEqual([])
    })

    it('opens the list with a trigger', async () => {
      const { instance, actionsRef, value } = await setup({ items: ['Alice'] })
      actionsRef.current!.insertTrigger()
      expect(value()).toEqual([text('@')])
      expect(isOpen(instance)).toBe(true)
      actionsRef.current!.close()
      expect(isOpen(instance)).toBe(false)
    })

    it('does nothing while read-only', async () => {
      const { actionsRef, onValueChange } = await setup({ readOnly: true, defaultValue: [ann] })
      actionsRef.current!.insertText('x')
      actionsRef.current!.clear()
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })
})
