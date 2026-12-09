import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import FileUploadAuditFixture from './fixtures/FileUploadAuditFixture.svelte'
import FileUploadOutsideFixture from './fixtures/FileUploadOutsideFixture.svelte'

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => {
  if (!String(args[0]).includes('now-destroyed effect')) errors.push(args)
})
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  expect(errors.splice(0)).toEqual([])
})

const PNG_BYTES = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  ),
  (character) => character.charCodeAt(0),
)

class InputRef {
  current: HTMLInputElement | null = null
}

const textFile = (name: string, size = 10) =>
  new File([new Uint8Array(size)], name, { type: 'text/plain', lastModified: 1 })
const pngFile = (name: string) =>
  new File([PNG_BYTES], name, { type: 'image/png', lastModified: 1 })

const fileList = (files: File[]) =>
  Object.assign([...files], { item: (index: number) => files[index] ?? null })

async function settle() {
  for (let index = 0; index < 4; index += 1) {
    await tick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
  await tick()
}

async function render(props: Record<string, any> = {}, fixture: any = FileUploadAuditFixture) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state({ ...props })
  apps.push(mount(fixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = (id: string) => container.querySelector<HTMLElement>(`[data-testid="${id}"]`)
  const input = () => container.querySelector<HTMLInputElement>('input[type="file"]')!
  return {
    container,
    get,
    input,
    root: () => get('root')!,
    dropzone: () => get('dropzone')!,
    trigger: () => get('trigger'),
    list: () => get('list')!,
    rejected: () => get('rejected')!,
    clear: () => get('clear'),
    status: () => container.querySelector<HTMLElement>('[role="status"]')!,
    names: () =>
      [...container.querySelectorAll<HTMLElement>('[data-testid^="name-"]')].map(
        (element) => element.textContent,
      ),
    rejectedNames: () =>
      [...container.querySelectorAll<HTMLElement>('[data-testid^="rejected-name-"]')].map(
        (element) => element.textContent,
      ),
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
    async pick(files: File[]) {
      const element = input()
      let held: unknown = fileList(files)
      Object.defineProperty(element, 'files', {
        configurable: true,
        get: () => held,
        set: (next) => {
          held = next
        },
      })
      element.dispatchEvent(new Event('change', { bubbles: true }))
      await settle()
    },
    async click(element: HTMLElement) {
      element.click()
      await settle()
    },
  }
}

function dragEvent(type: string, files: File[] = []) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  const items = files.map((file) => ({
    kind: 'file',
    type: file.type,
    getAsFile: () => (type === 'drop' ? file : null),
    webkitGetAsEntry: () => null,
  }))
  Object.defineProperty(event, 'dataTransfer', {
    value: {
      dropEffect: 'copy',
      effectAllowed: 'all',
      types: files.length ? ['Files'] : [],
      items,
      files: fileList(type === 'drop' ? files : []),
      getData: () => '',
      setData: () => {},
      clearData: () => {},
    },
  })
  return event
}

function mockObjectUrls() {
  if (typeof URL.createObjectURL === 'function') return
  let count = 0
  ;(URL as any).createObjectURL = () => `blob:preview-${(count += 1)}`
  ;(URL as any).revokeObjectURL = () => {}
}

describe('FileUpload: structure', () => {
  it('renders the Root as a div with the file input and the status region after its children', async () => {
    const view = await render()
    const root = view.root()
    expect(root.tagName).toBe('DIV')
    const last = [...root.children].slice(-2)
    expect(last[0]).toBe(view.input())
    expect(last[1]).toBe(view.status())
    expect(root.hasAttribute('role')).toBe(false)
  })

  it('renders the input as a file input hidden from assistive technology and out of the tab order', async () => {
    const view = await render({ root: { multiple: true, accept: 'image/*', name: 'docs' } })
    const input = view.input()
    expect(input.type).toBe('file')
    expect(input.getAttribute('aria-hidden')).toBe('true')
    expect(input.tabIndex).toBe(-1)
    expect(input.multiple).toBe(true)
    expect(input.getAttribute('accept')).toBe('image/*')
    expect(input.name).toBe('docs')
  })

  it('renders the status region as a polite live region', async () => {
    const view = await render()
    expect(view.status().getAttribute('role')).toBe('status')
    expect(view.status().getAttribute('aria-live')).toBe('polite')
    expect(view.status().getAttribute('aria-atomic')).toBe('true')
  })

  it('renders the Dropzone as a button named by its content, with the id of its key', async () => {
    const view = await render()
    const zone = view.dropzone()
    expect(zone.tagName).toBe('DIV')
    expect(zone.getAttribute('role')).toBe('button')
    expect(zone.tabIndex).toBe(0)
    expect(zone.id).toMatch(/^base-ui-/)
    expect(zone.hasAttribute('aria-labelledby')).toBe(false)
  })

  it('leaves the Dropzone a plain target around a Trigger, which is the button', async () => {
    const view = await render({ triggerAt: 'inside' })
    expect(view.dropzone().hasAttribute('role')).toBe(false)
    expect(view.dropzone().hasAttribute('tabindex')).toBe(false)
    expect(view.trigger()!.tagName).toBe('BUTTON')
    expect(view.trigger()!.id).toMatch(/^base-ui-/)
  })

  it('makes the Dropzone a plain target with openOnPress false and the Trigger a button beside it', async () => {
    const view = await render({ dropzone: { openOnPress: false }, triggerAt: 'outside' })
    expect(view.dropzone().hasAttribute('role')).toBe(false)
    expect(view.trigger()!.tagName).toBe('BUTTON')
  })

  it('renders the List as a ul that stays when empty, marking it', async () => {
    const view = await render()
    expect(view.list().tagName).toBe('UL')
    expect(view.list().hasAttribute('data-empty')).toBe(true)
    expect(view.list().hasAttribute('data-rejected')).toBe(false)
    expect(view.rejected().hasAttribute('data-rejected')).toBe(true)
    expect(view.rejected().hasAttribute('data-empty')).toBe(true)
  })

  it('writes the state attributes of the Root', async () => {
    const view = await render({ root: { disabled: true, readOnly: true, required: true } })
    expect(view.root().hasAttribute('data-disabled')).toBe(true)
    expect(view.root().hasAttribute('data-readonly')).toBe(true)
    expect(view.root().hasAttribute('data-required')).toBe(true)
    expect(view.root().hasAttribute('data-dragging')).toBe(false)
    expect(view.input().disabled).toBe(true)
    expect(view.input().required).toBe(true)
  })
})

describe('FileUpload: files', () => {
  it('adds the picked files and lists them, reporting them in the details', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { multiple: true, onValueChange } })
    const a = textFile('a.txt')
    const b = textFile('b.txt')
    await view.pick([a, b])
    expect(view.names()).toEqual(['a.txt', 'b.txt'])
    expect(onValueChange).toHaveBeenCalledTimes(1)
    const [value, details] = onValueChange.mock.calls[0]!
    expect(value).toEqual([a, b])
    expect(details.added).toEqual([a, b])
    expect(details.removed).toEqual([])
    expect(details.reason).toBe('input-change')
    expect(view.list().hasAttribute('data-empty')).toBe(false)
  })

  it('replaces the file held without multiple, reporting the removed one', async () => {
    const onValueChange = vi.fn()
    const first = textFile('a.txt')
    const view = await render({ initial: [first], root: { onValueChange } })
    expect(view.names()).toEqual(['a.txt'])
    const second = textFile('b.txt')
    await view.pick([second])
    expect(view.names()).toEqual(['b.txt'])
    expect(onValueChange.mock.calls[0]![1].removed).toEqual([first])
  })

  it('renders the name, the formatted size and a remove button named by the file', async () => {
    const view = await render({ initial: [textFile('report.txt', 2048)] })
    expect(view.get('name-report.txt')!.tagName).toBe('SPAN')
    expect(view.get('size-report.txt')!.textContent).toBe(
      new Intl.NumberFormat(undefined, {
        style: 'unit',
        unit: 'kilobyte',
        unitDisplay: 'short',
        maximumSignificantDigits: 3,
      }).format(2.05),
    )
    const remove = view.get('remove-report.txt')!
    expect(remove.tagName).toBe('BUTTON')
    expect(remove.getAttribute('aria-label')).toBe('Remove report.txt')
    expect(view.get('item-report.txt')!.tagName).toBe('LI')
  })

  it('gives ItemSize and ItemName snippets: the size and its bytes, and the name override', async () => {
    const view = await render({
      initial: [textFile('a.txt', 100)],
      sizeText: true,
      nameText: true,
    })
    expect(view.get('size-a.txt')!.textContent).toMatch(/\|100$/)
    expect(view.get('name-a.txt')!.textContent).toBe('custom')
  })

  it('removes a file with ItemRemove, reporting the removed file', async () => {
    const onValueChange = vi.fn()
    const file = textFile('a.txt')
    const view = await render({ initial: [file], root: { multiple: true, onValueChange } })
    await view.click(view.get('remove-a.txt')!)
    expect(view.names()).toEqual([])
    const [value, details] = onValueChange.mock.calls[0]!
    expect(value).toEqual([])
    expect(details.removed).toEqual([file])
    expect(details.reason).toBe('item-remove-press')
  })

  it('clears every file with Clear, and disables it while there is nothing to clear', async () => {
    const onValueChange = vi.fn()
    const view = await render({
      initial: [textFile('a.txt'), textFile('b.txt')],
      root: { multiple: true, onValueChange },
    })
    const clear = view.clear()!
    expect(clear.hasAttribute('data-disabled')).toBe(false)
    await view.click(clear)
    expect(view.names()).toEqual([])
    expect(onValueChange.mock.calls[0]![1].reason).toBe('clear-press')
    expect(view.clear()!.hasAttribute('data-disabled')).toBe(true)
    expect(view.clear()!.getAttribute('aria-disabled')).toBe('true')
  })

  it('keeps the files a canceled change would add out of a controlled value', async () => {
    const view = await render({
      controlled: true,
      root: { onValueChange: (_: File[], details: any) => details.cancel() },
    })
    await view.pick([textFile('a.txt')])
    expect(view.names()).toEqual([])
  })

  it('follows a controlled value the app sets', async () => {
    const view = await render({ controlled: true, initial: [textFile('a.txt')] })
    expect(view.names()).toEqual(['a.txt'])
    await view.click(view.get('remove-a.txt')!)
    expect(view.names()).toEqual([])
  })

  it('adds files dropped on the Dropzone', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange } })
    const file = textFile('dropped.txt')
    view.dropzone().dispatchEvent(dragEvent('dragenter', [file]))
    view.dropzone().dispatchEvent(dragEvent('dragover', [file]))
    view.dropzone().dispatchEvent(dragEvent('drop', [file]))
    await settle()
    expect(view.names()).toEqual(['dropped.txt'])
    expect(onValueChange.mock.calls[0]![1].reason).toBe('drop')
  })

  it('marks the Dropzone and the Root while files are dragged over it', async () => {
    const view = await render()
    const file = textFile('a.txt')
    view.dropzone().dispatchEvent(dragEvent('dragenter', [file]))
    await settle()
    expect(view.dropzone().hasAttribute('data-dragging')).toBe(true)
    expect(view.root().hasAttribute('data-dragging')).toBe(true)
    view.dropzone().dispatchEvent(dragEvent('dragleave'))
    await settle()
    expect(view.dropzone().hasAttribute('data-dragging')).toBe(false)
    expect(view.root().hasAttribute('data-dragging')).toBe(false)
  })
})

describe('FileUpload: rejections', () => {
  it('lists the files that fail the rules in the rejected List and reports them', async () => {
    const onFileReject = vi.fn()
    const view = await render({ root: { accept: 'image/*', onFileReject } })
    await view.pick([textFile('a.txt')])
    expect(view.names()).toEqual([])
    expect(view.rejectedNames()).toEqual(['a.txt'])
    expect(onFileReject).toHaveBeenCalledTimes(1)
    expect(onFileReject.mock.calls[0]![0][0].file.name).toBe('a.txt')
    expect(view.rejected().hasAttribute('data-empty')).toBe(false)
  })

  it('shows the errors of a rejected file and describes its remove button by them', async () => {
    const view = await render({ root: { maxSize: 5 }, errorText: true })
    await view.pick([textFile('big.txt', 50)])
    const error = view.get('rejected-error-big.txt')!
    expect(error.tagName).toBe('SPAN')
    expect(error.textContent).toBe('file-too-large')
    const remove = view.get('rejected-remove-big.txt')!
    expect(remove.getAttribute('aria-describedby')).toBe(error.id)
    expect(remove.getAttribute('aria-label')).toMatch(/big\.txt/)
  })

  it('writes the messages of the errors as the default text of ItemError', async () => {
    const view = await render({ root: { maxSize: 5 } })
    await view.pick([textFile('big.txt', 50)])
    expect(view.get('rejected-error-big.txt')!.textContent!.length).toBeGreaterThan(0)
  })

  it('renders no ItemError for a file without errors', async () => {
    const view = await render({ initial: [textFile('a.txt')] })
    expect(view.get('rejected-error-a.txt')).toBeNull()
  })

  it('dismisses a rejection with its remove button', async () => {
    const view = await render({ root: { accept: 'image/*' } })
    await view.pick([textFile('a.txt')])
    await view.click(view.get('rejected-remove-a.txt')!)
    expect(view.rejectedNames()).toEqual([])
  })

  it('stops adding files at maxFiles and marks the Root', async () => {
    const view = await render({ root: { multiple: true, maxFiles: 1 } })
    await view.pick([textFile('a.txt'), textFile('b.txt')])
    expect(view.names()).toEqual(['a.txt'])
    expect(view.rejectedNames()).toEqual(['b.txt'])
    expect(view.root().hasAttribute('data-max-reached')).toBe(true)
  })
})

describe('FileUpload: preview', () => {
  it('renders an image from an object URL for an image file and nothing for another', async () => {
    mockObjectUrls()
    const view = await render({
      initial: [pngFile('a.png'), textFile('b.txt')],
      root: { multiple: true },
      showPreview: true,
    })
    const image = view.get('preview-a.png')!
    expect(image.tagName).toBe('IMG')
    expect(image.getAttribute('src')).toMatch(/^blob:/)
    expect(image.getAttribute('alt')).toBe('')
    expect(view.get('preview-b.txt')).toBeNull()
  })

  it('revokes the object URL when the file is removed', async () => {
    mockObjectUrls()
    const revoke = vi.spyOn(URL, 'revokeObjectURL')
    const view = await render({
      initial: [pngFile('a.png')],
      root: { multiple: true },
      showPreview: true,
    })
    expect(view.get('preview-a.png')).not.toBeNull()
    await view.click(view.get('remove-a.png')!)
    expect(view.get('preview-a.png')).toBeNull()
    expect(revoke).toHaveBeenCalledTimes(1)
    revoke.mockRestore()
  })

  it('uses the alt the author gives', async () => {
    mockObjectUrls()
    const view = await render({
      initial: [pngFile('a.png')],
      showPreview: true,
      preview: { alt: 'Thumbnail' },
    })
    expect(view.get('preview-a.png')!.getAttribute('alt')).toBe('Thumbnail')
  })
})

describe('FileUpload: locks', () => {
  it('keeps the controls focusable and out of use while read-only', async () => {
    const view = await render({
      initial: [textFile('a.txt')],
      root: { readOnly: true },
      triggerAt: 'outside',
    })
    const remove = view.get('remove-a.txt')!
    expect(remove.getAttribute('aria-disabled')).toBe('true')
    expect(remove.hasAttribute('disabled')).toBe(false)
    expect(view.trigger()!.getAttribute('aria-disabled')).toBe('true')
    await view.click(remove)
    expect(view.names()).toEqual(['a.txt'])
  })

  it('disables the controls while disabled', async () => {
    const view = await render({
      initial: [textFile('a.txt')],
      root: { disabled: true },
      triggerAt: 'outside',
    })
    expect(view.trigger()!.hasAttribute('disabled')).toBe(true)
    expect(view.get('remove-a.txt')!.hasAttribute('disabled')).toBe(true)
    expect(view.get('item-a.txt')!.hasAttribute('data-disabled')).toBe(true)
  })
})

describe('FileUpload: Field', () => {
  it('names the Dropzone by the Field label and describes it by the Field description', async () => {
    const view = await render({ withField: true })
    const zone = view.dropzone()
    expect(zone.getAttribute('aria-labelledby')).toContain(view.get('label')!.id)
    expect(zone.getAttribute('aria-labelledby')).toContain(zone.id)
    expect(zone.getAttribute('aria-describedby')).toContain(view.get('description')!.id)
    expect(view.input().name).toBe('docs')
    expect(view.get('label')!.getAttribute('for')).toBe(view.input().id)
  })

  it('marks the Field filled and dirty after a pick', async () => {
    const view = await render({ withField: true })
    expect(view.get('field')!.hasAttribute('data-filled')).toBe(false)
    await view.pick([textFile('a.txt')])
    expect(view.get('field')!.hasAttribute('data-filled')).toBe(true)
    expect(view.get('field')!.hasAttribute('data-dirty')).toBe(true)
  })

  it('sets the ref of the input the app gives as an object and as a function', async () => {
    const object = new InputRef()
    let held: HTMLInputElement | null = null
    const first = await render({ root: { inputRef: object } })
    expect(object.current).toBe(first.input())
    const second = await render({
      root: { inputRef: (element: HTMLInputElement | null) => (held = element) },
    })
    expect(held).toBe(second.input())
  })
})

describe('FileUpload: Svelte idioms', () => {
  it('binds ref on the parts that take it', async () => {
    mockObjectUrls()
    const refs: Record<string, any> = {}
    const view = await render({
      initial: [pngFile('a.png')],
      triggerAt: 'inside',
      showPreview: true,
      record: (name: string, value: unknown) => (refs[name] = value),
    })
    expect(refs.refs.root).toBe(view.root())
    expect(refs.refs.dropzone).toBe(view.dropzone())
    expect(refs.refs.trigger).toBe(view.trigger())
    expect(refs.refs.list).toBe(view.list())
    expect(refs.refs.item).toBe(view.get('item-a.png'))
    expect(refs.refs.preview).toBe(view.get('preview-a.png'))
    expect(refs.refs.name).toBe(view.get('name-a.png'))
    expect(refs.refs.size).toBe(view.get('size-a.png'))
    expect(refs.refs.remove).toBe(view.get('remove-a.png'))
    expect(refs.refs.clear).toBe(view.clear())
  })

  it('passes class and style as values and as functions of the state', async () => {
    const view = await render({
      initial: [textFile('a.txt')],
      root: {
        multiple: true,
        class: (state: { maxReached: boolean }) => (state.maxReached ? 'full' : 'room'),
        style: (state: { dragging: boolean }) => `--dragging: ${state.dragging}`,
      },
      dropzone: { class: 'zone', style: { color: 'red' } },
      list: { class: (state: { empty: boolean }) => (state.empty ? 'none' : 'some') },
    })
    expect(view.root().className).toBe('room')
    expect(view.root().style.getPropertyValue('--dragging')).toBe('false')
    expect(view.dropzone().className).toBe('zone')
    expect(view.dropzone().style.color).toBe('red')
    expect(view.list().className).toBe('some')
    await view.click(view.get('remove-a.txt')!)
    expect(view.list().className).toBe('none')
  })

  it('renders the Root and an Item through render snippets with props and state', async () => {
    const view = await render({
      initial: [textFile('a.txt')],
      renderRoot: true,
      renderItem: true,
    })
    expect(view.root().tagName).toBe('SECTION')
    expect(view.root().getAttribute('data-rendered-dragging')).toBe('false')
    const item = view.get('item-a.txt')!
    expect(item.tagName).toBe('ARTICLE')
    expect(item.getAttribute('data-rendered-name')).toBe('a.txt')
    expect(view.get('name-a.txt')!.textContent).toBe('a.txt')
  })

  it('passes attributes and handlers through to the elements', async () => {
    const onclick = vi.fn()
    const onfocus = vi.fn()
    const view = await render({
      initial: [textFile('a.txt')],
      root: { 'data-x': '1', id: 'picked' },
      dropzone: { title: 'drop', onfocus },
      item: { title: 'row', onclick },
    })
    expect(view.input().id).toBe('picked')
    expect(view.root().getAttribute('data-x')).toBe('1')
    expect(view.dropzone().title).toBe('drop')
    expect(view.get('item-a.txt')!.title).toBe('row')
    view.dropzone().focus()
    expect(onfocus).toHaveBeenCalledTimes(1)
    await view.click(view.get('item-a.txt')!)
    expect(onclick).toHaveBeenCalledTimes(1)
  })

  it('opens the picker with a press on the Dropzone and on the Trigger', async () => {
    const view = await render({ triggerAt: 'outside', dropzone: { id: 'mine' } })
    expect(view.dropzone().id).toBe('mine')
    const open = vi.spyOn(view.input(), 'click').mockImplementation(() => {})
    await view.click(view.dropzone())
    expect(open).toHaveBeenCalledTimes(1)
    await view.click(view.trigger()!)
    expect(open).toHaveBeenCalledTimes(2)
  })

  it('runs an attachment on an Item', async () => {
    const attached: HTMLElement[] = []
    const view = await render({
      initial: [textFile('a.txt')],
      attachItem: (node: HTMLElement) => void attached.push(node),
    })
    expect(attached).toEqual([view.get('item-a.txt')])
  })

  it('throws for a part rendered outside a Root', async () => {
    expect(() => {
      const container = document.createElement('div')
      document.body.append(container)
      apps.push(mount(FileUploadOutsideFixture, { target: container }))
    }).toThrow('Base UI: FileUploadRootContext is missing')
  })

  it('throws for an Item part rendered outside an Item', async () => {
    expect(() => {
      const container = document.createElement('div')
      document.body.append(container)
      apps.push(mount(FileUploadOutsideFixture, { target: container, props: { inside: true } }))
    }).toThrow('Base UI: FileUploadItemContext is missing')
  })
})

describe('FileUpload: development warnings', () => {
  const take = () => errors.splice(0).map((entry) => String(entry[0]))
  const nativeWarning = 'expected a native <button>'

  it('warns once when the Trigger renders a non-button element', async () => {
    await render({ triggerAt: 'outside', divTrigger: true })
    expect(take().filter((message) => message.includes(nativeWarning))).toHaveLength(1)
  })

  it('warns when an ItemRemove renders a non-button element', async () => {
    await render({ initial: [textFile('a.txt')], divRemove: true })
    expect(take().filter((message) => message.includes(nativeWarning))).toHaveLength(1)
  })

  it('warns when the Clear renders a non-button element', async () => {
    await render({ divClear: true })
    expect(take().filter((message) => message.includes(nativeWarning))).toHaveLength(1)
  })

  it('warns when a Dropzone with nativeButton renders a div', async () => {
    await render({ nativeZone: true })
    expect(take().filter((message) => message.includes(nativeWarning))).toHaveLength(1)
  })

  it('warns when the value switches from controlled to uncontrolled', async () => {
    const view = await render({ controlled: true, initial: [textFile('a.txt')] })
    expect(take()).toEqual([])
    await view.update({ controlled: false })
    expect(take().some((message) => /controlled/.test(message) && /FileUpload/.test(message))).toBe(
      true,
    )
  })
})
