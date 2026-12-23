// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))
const key = (target: Element, name: string, init: KeyboardEventInit = {}) =>
  target.dispatchEvent(
    new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: name, ...init }),
  )
const type = (input: HTMLTextAreaElement, text: string) => {
  input.value = text
  input.setSelectionRange(text.length, text.length)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

describe('the prompt input primitive in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let prompt: typeof import('../../src/prompt-input')
  let links: typeof import('../../src/file-upload-link')
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    prompt = await import('../../src/prompt-input')
    links = await import('../../src/file-upload-link')
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const render = (
    options: Record<string, unknown> = {},
    submitProps: Record<string, unknown> = {},
  ) => {
    const root = k.kernel.createInstance(prompt.promptInputPrimitive as never, {
      host: k.testHost.host(),
      options,
    })
    const input = k.kernel.createInstance(prompt.promptInputInputPrimitive as never, {
      host: k.testHost.host(),
      options: { root },
    })
    const part = (
      instance: unknown,
      slot: string,
      tag: string,
      props: Record<string, unknown> = {},
      parent?: Element,
    ) => {
      const mounted = mount(instance as never, slot, { tag, props, container: () => parent })
      unmounts.push(mounted.unmount)
      return mounted.element
    }
    const form = part(root, 'root', 'form') as HTMLFormElement
    const field = part(input, 'root', 'textarea', {}, form) as HTMLTextAreaElement
    const submit = part(root, 'submit', 'button', submitProps, form) as HTMLButtonElement
    const status = part(root, 'status', 'span', {}, form)
    return { root, input, form, field, submit, status }
  }

  it('renders the form, the field and the Submit with their state', async () => {
    const { form, field, submit } = render()
    await flush()
    expect(form.getAttribute('data-status')).toBe('ready')
    expect(form.hasAttribute('data-empty')).toBe(true)
    expect(field.getAttribute('name')).toBe('message')
    expect(field.getAttribute('enterkeyhint')).toBe('send')
    expect(field.getAttribute('rows')).toBe('1')
    expect(submit.getAttribute('type')).toBe('submit')
    expect(submit.getAttribute('aria-disabled')).toBe('true')
    expect(submit.getAttribute('aria-label')).toBe('Send message')
    expect(submit.getAttribute('data-action')).toBe('send')
    type(field, 'Hello')
    await flush()
    expect(form.hasAttribute('data-empty')).toBe(false)
    expect(submit.hasAttribute('aria-disabled')).toBe(false)
  })

  it('sends once on Enter with the Submit as submitter, then clears the field', async () => {
    const onSubmit = vi.fn()
    const { form, field, submit, status } = render({ onSubmit })
    const submits: (Element | null)[] = []
    form.addEventListener('submit', (event) => submits.push((event as SubmitEvent).submitter))
    await flush()
    type(field, 'Hello')
    await flush()
    expect(key(field, 'Enter')).toBe(false)
    expect(submits).toEqual([submit])
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit.mock.calls[0]![0]).toEqual({ text: 'Hello', files: [] })
    expect(onSubmit.mock.calls[0]![1].reason).toBe('keyboard')
    expect(field.value).toBe('')
    expect(status.textContent).toBe('Message sent')
  })

  it('keeps the draft when onSubmit cancels', async () => {
    const { field } = render({
      onSubmit: (_: unknown, details: { cancel(): void }) => details.cancel(),
    })
    await flush()
    type(field, 'Hello')
    await flush()
    key(field, 'Enter')
    expect(field.value).toBe('Hello')
  })

  it('leaves Shift+Enter, a composing Enter and Enter in mod-enter mode to the field', async () => {
    const onSubmit = vi.fn()
    const { field } = render({ onSubmit, submitMode: 'mod-enter' })
    await flush()
    type(field, 'Hello')
    await flush()
    expect(key(field, 'Enter', { shiftKey: true })).toBe(true)
    expect(key(field, 'Enter')).toBe(true)
    expect(key(field, 'Enter', { ctrlKey: true, keyCode: 229 })).toBe(true)
    expect(onSubmit).not.toHaveBeenCalled()
    expect(key(field, 'Enter', { ctrlKey: true })).toBe(false)
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('does not send after a Safari-order composition end', async () => {
    const onSubmit = vi.fn()
    const { field } = render({ onSubmit })
    await flush()
    type(field, 'こんにちは')
    await flush()
    field.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }))
    expect(key(field, 'Enter', { keyCode: 229 })).toBe(true)
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('blocks Enter without sending while the Submit is disabled or the reply streams', async () => {
    const onSubmit = vi.fn()
    const disabled = render({ onSubmit }, { disabled: true })
    await flush()
    type(disabled.field, 'Hello')
    await flush()
    expect(key(disabled.field, 'Enter')).toBe(false)
    expect(onSubmit).not.toHaveBeenCalled()
    expect(disabled.field.value).toBe('Hello')

    const streaming = render({ onSubmit, status: 'streaming' })
    await flush()
    type(streaming.field, 'Hello')
    await flush()
    expect(streaming.submit.getAttribute('data-action')).toBe('stop')
    expect(streaming.submit.getAttribute('type')).toBe('button')
    expect(key(streaming.field, 'Enter')).toBe(false)
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('stops on a Submit press while busy, and on Escape only with stopOnEscape', async () => {
    const onStop = vi.fn()
    const plain = render({ onStop, status: 'streaming' })
    await flush()
    expect(plain.submit.getAttribute('aria-label')).toBe('Stop response')
    expect(key(plain.field, 'Escape')).toBe(true)
    expect(onStop).not.toHaveBeenCalled()
    plain.submit.click()
    expect(onStop).toHaveBeenCalledTimes(1)
    expect(onStop.mock.calls[0]![0].reason).toBe('cancel-press')
    expect(plain.status.textContent).toBe('Stopped')

    const escape = render({ onStop, status: 'streaming', stopOnEscape: true })
    await flush()
    expect(key(escape.field, 'Escape')).toBe(false)
    expect(onStop).toHaveBeenCalledTimes(2)
    expect(onStop.mock.calls[1]![0].reason).toBe('escape-key')
  })

  it('runs submitAction as submitted, and a stop aborts its signal and ends it', async () => {
    let signal: AbortSignal | undefined
    const submitAction = vi.fn((_message: unknown, details: { signal: AbortSignal }) => {
      signal = details.signal
      return new Promise(() => {})
    })
    const { form, field, submit } = render({ submitAction })
    await flush()
    type(field, 'Hello')
    await flush()
    key(field, 'Enter')
    await flush()
    expect(submitAction).toHaveBeenCalledTimes(1)
    expect(form.getAttribute('data-status')).toBe('submitted')
    expect(form.hasAttribute('data-pending')).toBe(true)
    expect(submit.getAttribute('data-action')).toBe('stop')
    submit.click()
    expect(signal!.aborted).toBe(true)
    await flush()
    expect(form.getAttribute('data-status')).toBe('ready')
  })

  it('puts a failed message back into an empty field, never over a newer draft', async () => {
    let fail!: (error: Error) => void
    const onActionError = vi.fn()
    const submitAction = () =>
      new Promise((_, reject) => {
        fail = reject
      })
    const first = render({ submitAction, onActionError })
    await flush()
    type(first.field, 'Hello')
    await flush()
    key(first.field, 'Enter')
    expect(first.field.value).toBe('')
    fail(new Error('offline'))
    await flush()
    expect(first.field.value).toBe('Hello')
    expect(onActionError).toHaveBeenCalledTimes(1)
    expect(first.form.getAttribute('data-status')).toBe('error')
    expect(first.status.textContent).toBe('Message not sent')

    const second = render({ submitAction, onActionError, history: [] })
    await flush()
    type(second.field, 'Hello')
    await flush()
    key(second.field, 'Enter')
    type(second.field, 'Newer')
    await flush()
    fail(new Error('offline'))
    await flush()
    expect(second.field.value).toBe('Newer')
    second.field.setSelectionRange(0, 0)
    key(second.field, 'ArrowUp')
    expect(second.field.value).toBe('Hello')
  })

  it('recalls earlier messages and the draft with the arrows', async () => {
    const { field, status } = render({ history: ['first', 'second'] })
    await flush()
    type(field, 'draft')
    await flush()
    field.setSelectionRange(0, 0)
    expect(key(field, 'ArrowUp')).toBe(false)
    expect(field.value).toBe('second')
    expect(status.textContent).toBe('Earlier message 1 of 2')
    expect(key(field, 'ArrowUp')).toBe(false)
    expect(field.value).toBe('first')
    field.setSelectionRange(field.value.length, field.value.length)
    key(field, 'ArrowDown')
    field.setSelectionRange(field.value.length, field.value.length)
    key(field, 'ArrowDown')
    expect(field.value).toBe('draft')
    expect(status.textContent).toBe('Draft restored')
  })

  it('reads the files of a File Upload inside the form into the message and clears them', async () => {
    const onSubmit = vi.fn()
    const { form, field, submit } = render({ onSubmit })
    const zone = document.createElement('div')
    form.prepend(zone)
    const file = new File(['x'], 'a.txt')
    let files: readonly File[] = [file]
    const watchers = new Set<() => void>()
    const unlink = links.linkFileUpload({
      element: zone,
      files: () => files,
      pending: () => false,
      write(next) {
        files = next
        for (const watcher of watchers) watcher()
      },
      watch(fn) {
        watchers.add(fn)
        fn()
        return () => watchers.delete(fn)
      },
    })
    unmounts.push(unlink)
    await flush()
    expect(form.hasAttribute('data-empty')).toBe(false)
    expect(submit.hasAttribute('aria-disabled')).toBe(false)
    submit.click()
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit.mock.calls[0]![0]).toEqual({ text: '', files: [file] })
    expect(onSubmit.mock.calls[0]![1].reason).toBe('submit-press')
    expect(files).toEqual([])
    await flush()
    expect(form.hasAttribute('data-empty')).toBe(true)
    expect(field.value).toBe('')
  })

  it('puts files back only into the source they came from, or a new one of its kind', async () => {
    let fail!: (error: Error) => void
    const submitAction = () =>
      new Promise((_, reject) => {
        fail = reject
      })
    const { form, submit } = render({ submitAction, onActionError() {} })
    const source = (kind: string | undefined, own: readonly File[] = []) => {
      const element = document.createElement('div')
      form.prepend(element)
      const link = { kind, files: own, unlink: () => {} }
      link.unlink = links.linkFileUpload({
        element,
        kind,
        files: () => link.files,
        pending: () => false,
        write(next) {
          link.files = next
        },
        watch(fn) {
          fn()
          return () => {}
        },
      })
      unmounts.push(link.unlink)
      return link
    }
    const file = new File(['x'], 'take.webm')
    const send = async (from: ReturnType<typeof source>) => {
      await flush()
      submit.click()
      await flush()
      expect(from.files).toEqual([])
      from.unlink()
    }
    const first = source('recorder', [file])
    const upload = source(undefined)
    await send(first)
    fail(new Error('offline'))
    await flush()
    expect(upload.files).toEqual([])

    const second = source('recorder', [file])
    await send(second)
    const again = source('recorder')
    await flush()
    fail(new Error('offline'))
    await flush()
    expect(upload.files).toEqual([])
    expect(again.files).toEqual([file])
  })

  it('keeps focus in the field on a pointer press of the Submit', async () => {
    const { field, submit } = render()
    await flush()
    field.focus()
    const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    expect(submit.dispatchEvent(event)).toBe(false)
  })

  it('sends and stops through actionsRef', async () => {
    const actionsRef: { current: { submit(): void; stop(): void } | null } = { current: null }
    const onSubmit = vi.fn()
    const { field } = render({ onSubmit, actionsRef })
    await flush()
    type(field, 'Hi')
    await flush()
    actionsRef.current!.submit()
    expect(onSubmit.mock.calls[0]![1].reason).toBe('imperative-action')
  })
})
