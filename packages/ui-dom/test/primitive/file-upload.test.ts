// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))
const makeFile = (name: string, type = 'application/pdf') =>
  new File([new Uint8Array(10)], name, { type, lastModified: 1 })

/** A file drop on the document's body; returns whether something prevented it. */
const drop = () => {
  const event = new Event('drop', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'dataTransfer', { value: { types: ['Files'], files: [] } })
  document.body.dispatchEvent(event)
  return event.defaultPrevented
}

describe('fileUploadPrimitive in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let fileUpload: typeof import('../../src/file-upload')
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    fileUpload = await import('../../src/file-upload')
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const create = (options: Record<string, unknown> = {}) =>
    k.kernel.createInstance(fileUpload.fileUploadPrimitive, { host: k.testHost.host(), options })
  const render = (
    instance: ReturnType<typeof create>,
    slot: string,
    tag: string,
    props: Record<string, unknown> = {},
    parent?: Element,
  ) => {
    const part = mount(instance as never, slot, { tag, props, container: () => parent })
    unmounts.push(part.unmount)
    return part
  }
  /** A Root with a Dropzone, a List of one Item per file with its ItemRemove, the input and status. */
  const upload = (files: File[], options: Record<string, unknown> = {}, zone = {}) => {
    const instance = create({ defaultValue: files, multiple: true, ...options })
    const root = render(instance, 'root', 'div').element
    const dropzone = render(instance, 'dropzone', 'div', { key: 'z', ...zone }, root).element
    const list = render(instance, 'list', 'ul', {}, root).element
    const removes = files.map((file, index) => {
      const item = { key: `i${index}`, file, rejected: false }
      const li = render(instance, 'item', 'li', { key: item.key, file }, list).element
      return render(instance, 'itemRemove', 'button', { key: `r${index}`, item }, li).element
    })
    const input = render(instance, 'input', 'input', {}, root).element as HTMLInputElement
    const status = render(instance, 'status', 'div', {}, root).element
    return { instance, root, dropzone, list, removes, input, status }
  }

  it('renders the Dropzone as a button and the input as a hidden file input', async () => {
    const { dropzone, input } = upload([makeFile('a.pdf')], { accept: 'image/*' })
    await flush()
    expect(dropzone.getAttribute('role')).toBe('button')
    expect(dropzone.getAttribute('tabindex')).toBe('0')
    expect(input.getAttribute('type')).toBe('file')
    expect(input.hasAttribute('multiple')).toBe(true)
    expect(input.getAttribute('accept')).toBe('image/*')
    expect(input.getAttribute('aria-hidden')).toBe('true')
  })

  it('falls back to openOnPress true when the Dropzone is not given it', async () => {
    expect(fileUpload.fileUploadPrimitive.slots.dropzone.props.openOnPress.default).toBeUndefined()
    const unset = upload([]).dropzone
    const given = upload([], {}, { openOnPress: true }).dropzone
    await flush()
    expect(unset.getAttribute('role')).toBe('button')
    expect(unset.getAttribute('tabindex')).toBe('0')
    expect(given.getAttribute('role')).toBe(unset.getAttribute('role'))
  })

  it('leaves the Dropzone a plain element with openOnPress false', async () => {
    const { dropzone } = upload([], {}, { openOnPress: false })
    await flush()
    expect(dropzone.hasAttribute('role')).toBe(false)
    expect(dropzone.hasAttribute('tabindex')).toBe(false)
    expect(dropzone.hasAttribute('id')).toBe(false)
  })

  it('stops the Dropzone being a button once a Trigger is bound inside it', async () => {
    const { instance, dropzone } = upload([])
    await flush()
    expect(dropzone.getAttribute('role')).toBe('button')
    render(instance, 'trigger', 'button', { key: 't', zone: 'z' }, dropzone)
    await flush()
    expect(dropzone.hasAttribute('role')).toBe(false)
  })

  it('names ItemRemove after its file and removes that file with reason item-remove-press', async () => {
    const onValueChange = vi.fn()
    const a = makeFile('a.pdf')
    const b = makeFile('b.pdf')
    const { removes } = upload([a, b], { onValueChange })
    await flush()
    expect(removes[1].getAttribute('aria-label')).toBe('Remove b.pdf')
    removes[1].click()
    expect(onValueChange.mock.calls[0][0]).toEqual([a])
    expect(onValueChange.mock.calls[0][1].reason).toBe('item-remove-press')
    expect(onValueChange.mock.calls[0][1].removed).toEqual([b])
  })

  it('adds the picked files with reason input-change', async () => {
    const onValueChange = vi.fn()
    const { input } = upload([], { onValueChange })
    await flush()
    const file = makeFile('c.pdf')
    Object.defineProperty(input, 'files', { configurable: true, value: [file] })
    input.dispatchEvent(new Event('change', { bubbles: true }))
    await flush()
    expect(onValueChange.mock.calls[0][0]).toEqual([file])
    expect(onValueChange.mock.calls[0][1].reason).toBe('input-change')
  })

  it('adds through actionsRef with the checks of a pick, and drops the ref on unmount', async () => {
    const onValueChange = vi.fn()
    const onFileReject = vi.fn()
    const actionsRef = {
      current: null as import('../../src/file-upload').FileUploadActions | null,
    }
    const { instance } = upload([], { onValueChange, onFileReject, actionsRef, accept: 'image/*' })
    const photo = makeFile('photo.jpg', 'image/jpeg')
    const pdf = makeFile('c.pdf')
    actionsRef.current!.add([photo, pdf])
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toEqual([photo])
    expect(onValueChange.mock.calls[0][1].reason).toBe('imperative-action')
    expect(onFileReject.mock.calls[0][0].map(({ file }: { file: File }) => file)).toEqual([pdf])
    expect(onFileReject.mock.calls[0][1].reason).toBe('imperative-action')
    instance.update({ disabled: true, actionsRef, onValueChange })
    actionsRef.current!.add([makeFile('d.jpg', 'image/jpeg')])
    expect(onValueChange).toHaveBeenCalledTimes(1)
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    expect(actionsRef.current).toBe(null)
  })

  it('adds the files of the call, not what its array becomes while `validate` is pending', async () => {
    const onValueChange = vi.fn()
    const actionsRef = {
      current: null as import('../../src/file-upload').FileUploadActions | null,
    }
    upload([], { onValueChange, actionsRef, validate: async () => null })
    const photo = makeFile('photo.jpg', 'image/jpeg')
    const files = [photo]
    actionsRef.current!.add(files)
    files.push(makeFile('later.jpg', 'image/jpeg'))
    await flush()
    expect(onValueChange.mock.calls[0][0]).toEqual([photo])
  })

  it('keeps Clear disabled while there is nothing to clear', () => {
    const instance = create()
    const clear = instance.part('clear' as never).evaluate({})
    expect(clear.attrs).toMatchObject({ 'aria-disabled': 'true', 'data-disabled': '' })
    expect(clear.attrs['aria-label']).toBe('Remove all files')
  })

  it('guards the document against a file drop while the Root is bound', async () => {
    const { root } = upload([])
    await flush()
    expect(root.isConnected).toBe(true)
    expect(drop()).toBe(true)
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    expect(drop()).toBe(false)
  })
})
