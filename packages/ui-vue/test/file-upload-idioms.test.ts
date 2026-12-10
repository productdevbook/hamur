import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { FileUpload } from '../src/file-upload'

const cleanups: (() => void)[] = []
let logs: { mock: { calls: unknown[][] }; mockClear(): void; mockRestore(): void }[] = []
beforeEach(() => {
  logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
})
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
  const logged = logs
    .flatMap((log) => log.mock.calls)
    .filter((call) => !String(call[0]).includes('ResizeObserver loop'))
  for (const log of logs) log.mockRestore()
  expect(logged).toEqual([])
})

function mount(render: () => VNode | VNode[]) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  app.mount(container)
  cleanups.push(() => {
    app.unmount()
    container.remove()
  })
  return container
}

const settle = async () => {
  for (let index = 0; index < 3; index += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 5))
  }
}
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement
const logged = () => logs.flatMap((log) => log.mock.calls).join(' ')
const clearLogs = () => {
  for (const log of logs) log.mockClear()
}

const PIXEL = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='

const file = (name: string, type = 'text/plain', size = 1) =>
  new File([new Uint8Array(size)], name, { type })

const pick = (container: Element, files: File[]) => {
  const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
  Object.defineProperty(input, 'files', {
    configurable: true,
    value: Object.assign([...files], { item: (index: number) => files[index] ?? null }),
  })
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

const dragEvent = (type: string, types = ['Files']) =>
  Object.assign(new Event(type, { bubbles: true, cancelable: true }), {
    dataTransfer: { types, items: [], files: [], dropEffect: 'none' },
  })

const list = (rejected = false) =>
  h(FileUpload.List, { 'data-testid': rejected ? 'rejected' : 'list', rejected }, (item: File) =>
    h(FileUpload.Item, { file: item, 'data-testid': `item-${item.name}` }, () => [
      h(FileUpload.ItemName, { 'data-testid': `name-${item.name}` }),
      h(FileUpload.ItemSize, { 'data-testid': `size-${item.name}` }),
      h(FileUpload.ItemError, { 'data-testid': `error-${item.name}` }),
      h(FileUpload.ItemRemove, { 'data-testid': `remove-${item.name}` }),
    ]),
  )

const root = (props: Record<string, unknown> = {}, extra: VNode[] = []) =>
  h(FileUpload.Root, { 'data-testid': 'root', ...props }, () => [
    h(FileUpload.Dropzone, { 'data-testid': 'zone' }, () => 'Drop files'),
    list(),
    list(true),
    h(FileUpload.Clear, { 'data-testid': 'clear' }, () => 'Clear all'),
    ...extra,
  ])

describe('FileUpload: the idioms of the File Upload before the primitive', () => {
  it('renders the Root with the file input and the status region as its last children', async () => {
    const container = mount(() => root({ name: 'files', multiple: true }))
    await settle()
    const rootElement = byId(container, 'root')
    expect(rootElement.tagName).toBe('DIV')
    expect(rootElement.hasAttribute('id')).toBe(false)
    expect(rootElement.hasAttribute('aria-labelledby')).toBe(false)
    const input = rootElement.querySelector<HTMLInputElement>('input[type="file"]')!
    expect(input.name).toBe('files')
    expect(input.multiple).toBe(true)
    expect(input.getAttribute('tabindex')).toBe('-1')
    expect(input.getAttribute('aria-hidden')).toBe('true')
    expect(input.style.position).toBe('absolute')
    const status = rootElement.lastElementChild as HTMLElement
    expect(status.getAttribute('role')).toBe('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(rootElement.children[rootElement.children.length - 2]).toBe(input)
  })

  it('renders the Dropzone as a button that names itself and sets the state attributes', async () => {
    const container = mount(() => root({ disabled: true, required: true }))
    await settle()
    const zone = byId(container, 'zone')
    expect(zone.getAttribute('role')).toBe('button')
    expect(zone.getAttribute('tabindex')).toBe('-1')
    expect(zone.getAttribute('aria-disabled')).toBe('true')
    expect(zone.id).toMatch(/^base-ui-/)
    expect(zone.getAttribute('aria-labelledby')).toBeNull()
    expect(zone.hasAttribute('data-disabled')).toBe(true)
    const rootElement = byId(container, 'root')
    expect(rootElement.hasAttribute('data-disabled')).toBe(true)
    expect(rootElement.hasAttribute('data-required')).toBe(true)
    expect(rootElement.querySelector<HTMLInputElement>('input[type="file"]')!.disabled).toBe(true)
  })

  it('renders a native button Dropzone with nativeButton', async () => {
    const container = mount(() =>
      h(FileUpload.Root, null, () =>
        h(
          FileUpload.Dropzone,
          { 'data-testid': 'zone', nativeButton: true, render: h('button') },
          () => 'Drop',
        ),
      ),
    )
    await settle()
    const zone = byId(container, 'zone')
    expect(zone.tagName).toBe('BUTTON')
    expect(zone.getAttribute('type')).toBe('button')
    expect(zone.hasAttribute('role')).toBe(false)
  })

  it('makes the Trigger the control and the Dropzone a drop target while it contains one', async () => {
    const container = mount(() =>
      h(FileUpload.Root, null, () =>
        h(FileUpload.Dropzone, { 'data-testid': 'zone' }, () => [
          'Drop here or',
          h(FileUpload.Trigger, { 'data-testid': 'trigger' }, () => 'browse'),
        ]),
      ),
    )
    await settle()
    const zone = byId(container, 'zone')
    expect(zone.hasAttribute('role')).toBe(false)
    expect(zone.hasAttribute('tabindex')).toBe(false)
    expect(byId(container, 'trigger').tagName).toBe('BUTTON')
    expect(byId(container, 'trigger').id).toMatch(/^base-ui-/)
  })

  it('opens the picker from a Dropzone press and from a Trigger press, and not while read-only', async () => {
    const container = mount(() =>
      h(FileUpload.Root, null, () => [
        h(FileUpload.Dropzone, { 'data-testid': 'zone' }, () => 'Drop'),
        h(FileUpload.Trigger, { 'data-testid': 'trigger' }, () => 'Browse'),
      ]),
    )
    await settle()
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
    const click = vi.spyOn(input, 'click')
    byId(container, 'zone').click()
    expect(click).toHaveBeenCalledTimes(1)
    byId(container, 'trigger').click()
    expect(click).toHaveBeenCalledTimes(2)

    const locked = mount(() =>
      h(FileUpload.Root, { readOnly: true }, () =>
        h(FileUpload.Trigger, { 'data-testid': 'trigger' }, () => 'Browse'),
      ),
    )
    await settle()
    const lockedInput = locked.querySelector<HTMLInputElement>('input[type="file"]')!
    const lockedClick = vi.spyOn(lockedInput, 'click')
    byId(locked, 'trigger').click()
    expect(lockedClick).not.toHaveBeenCalled()
    expect(byId(locked, 'trigger').getAttribute('aria-disabled')).toBe('true')
    expect(byId(locked, 'trigger').hasAttribute('disabled')).toBe(false)
  })

  it('adds the picked files: valueChange then update:value, with added and removed', async () => {
    const valueChange = vi.fn()
    const model = vi.fn()
    const container = mount(() =>
      root({ multiple: true, onValueChange: valueChange, 'onUpdate:value': model }),
    )
    await settle()
    const a = file('a.txt')
    pick(container, [a])
    await settle()
    expect(valueChange).toHaveBeenCalledTimes(1)
    expect(valueChange.mock.calls[0][0]).toEqual([a])
    expect(valueChange.mock.calls[0][1].reason).toBe('input-change')
    expect(valueChange.mock.calls[0][1].added).toEqual([a])
    expect(valueChange.mock.calls[0][1].removed).toEqual([])
    expect(model.mock.calls).toEqual([[[a]]])
    expect(byId(container, 'name-a.txt').textContent).toBe('a.txt')
    expect(byId(container, 'size-a.txt').textContent).toBe('1 byte')
    expect(byId(container, 'root').hasAttribute('data-filled')).toBe(false)
    expect(byId(container, 'list').hasAttribute('data-empty')).toBe(false)
  })

  it('replaces the file without multiple, and appends with it', async () => {
    const container = mount(() => root())
    await settle()
    pick(container, [file('a.txt')])
    await settle()
    pick(container, [file('b.txt')])
    await settle()
    expect(byId(container, 'item-a.txt')).toBeNull()
    expect(byId(container, 'item-b.txt')).not.toBeNull()

    const many = mount(() => root({ multiple: true }))
    await settle()
    pick(many, [file('a.txt')])
    await settle()
    pick(many, [file('b.txt')])
    await settle()
    expect(byId(many, 'item-a.txt')).not.toBeNull()
    expect(byId(many, 'item-b.txt')).not.toBeNull()
  })

  it('follows a v-model:value the parent writes and keeps a controlled value it holds', async () => {
    const a = file('a.txt')
    const b = file('b.txt')
    const value = ref<File[]>([a])
    const container = mount(() =>
      root({
        multiple: true,
        value: value.value,
        'onUpdate:value': (next: File[]) => (value.value = next),
      }),
    )
    await settle()
    expect(byId(container, 'item-a.txt')).not.toBeNull()
    pick(container, [b])
    await settle()
    expect(value.value).toEqual([a, b])
    expect(byId(container, 'item-b.txt')).not.toBeNull()
    value.value = []
    await settle()
    expect(byId(container, 'item-a.txt')).toBeNull()
    expect(byId(container, 'list').hasAttribute('data-empty')).toBe(true)

    const held = mount(() => root({ value: [a], onValueChange: () => {} }))
    await settle()
    pick(held, [b])
    await settle()
    expect(byId(held, 'item-b.txt')).toBeNull()
    expect(byId(held, 'item-a.txt')).not.toBeNull()
  })

  it('uses defaultValue as the first files', async () => {
    const container = mount(() => root({ defaultValue: [file('seed.txt')] }))
    await settle()
    expect(byId(container, 'name-seed.txt').textContent).toBe('seed.txt')
    expect(byId(container, 'root').hasAttribute('data-filled')).toBe(false)
  })

  it('rejects files over maxSize: fileReject reports and the rejected List shows why', async () => {
    const fileReject = vi.fn()
    const valueChange = vi.fn()
    const container = mount(() =>
      root({ maxSize: 10, onFileReject: fileReject, onValueChange: valueChange }),
    )
    await settle()
    pick(container, [file('big.txt', 'text/plain', 20)])
    await settle()
    expect(valueChange).not.toHaveBeenCalled()
    expect(fileReject).toHaveBeenCalledTimes(1)
    expect(fileReject.mock.calls[0][0][0].file.name).toBe('big.txt')
    expect(fileReject.mock.calls[0][1].reason).toBe('input-change')
    const rejected = byId(container, 'rejected')
    expect(rejected.hasAttribute('data-rejected')).toBe(true)
    expect(byId(rejected, 'item-big.txt').hasAttribute('data-rejected')).toBe(true)
    const error = byId(rejected, 'error-big.txt')
    expect(error.textContent).toContain('smaller than 10')
    expect(byId(rejected, 'remove-big.txt').getAttribute('aria-describedby')).toBe(error.id)
    expect(byId(container, 'list').hasAttribute('data-empty')).toBe(true)
  })

  it('calls the item slot and a function default slot with (file, index) and the part slots', async () => {
    const a = file('a.txt', 'text/plain', 2048)
    const container = mount(() =>
      h(FileUpload.Root, { defaultValue: [a, file('b.txt')], multiple: true }, () => [
        h(
          FileUpload.List,
          { 'data-testid': 'list' },
          {
            item: (item: File, index: number) =>
              h(FileUpload.Item, { file: item, 'data-testid': `item-${index}` }, () => [
                h(FileUpload.ItemName, null, () => `${index}:${item.name}`),
                h(
                  FileUpload.ItemSize,
                  { 'data-testid': `size-${index}` },
                  (formatted: string, bytes: number) => `${formatted}|${bytes}`,
                ),
              ]),
          },
        ),
        h(FileUpload.List, { 'data-testid': 'rejected', rejected: true }, () => 'plain'),
      ]),
    )
    await settle()
    expect(byId(container, 'item-0').textContent).toBe('0:a.txt2.05 kB|2048')
    expect(byId(container, 'item-1').textContent).toContain('1:b.txt')
    expect(byId(container, 'rejected').textContent).toBe('plain')
  })

  it('calls the ItemError slot with the errors', async () => {
    const container = mount(() =>
      h(FileUpload.Root, { maxSize: 1 }, () => [
        h(FileUpload.List, { rejected: true }, (item: File) =>
          h(FileUpload.Item, { file: item }, () =>
            h(
              FileUpload.ItemError,
              { 'data-testid': 'error' },
              (errors: readonly { code: string }[]) => errors.map((error) => error.code).join(','),
            ),
          ),
        ),
      ]),
    )
    await settle()
    pick(container, [file('big.txt', 'text/plain', 5)])
    await settle()
    expect(byId(container, 'error').textContent).not.toBe('')
    expect(byId(container, 'error').textContent).toMatch(/^[a-z-]+(,[a-z-]+)*$/)
  })

  it('removes a file with ItemRemove, named after it, and reports item-remove-press', async () => {
    const valueChange = vi.fn()
    const container = mount(() =>
      root({
        multiple: true,
        defaultValue: [file('a.txt'), file('b.txt')],
        onValueChange: valueChange,
      }),
    )
    await settle()
    const remove = byId(container, 'remove-a.txt')
    expect(remove.tagName).toBe('BUTTON')
    expect(remove.getAttribute('aria-label')).toBe('Remove a.txt')
    remove.click()
    await settle()
    expect(valueChange.mock.calls[0][1].reason).toBe('item-remove-press')
    expect(valueChange.mock.calls[0][1].removed.map((entry: File) => entry.name)).toEqual(['a.txt'])
    expect(byId(container, 'item-a.txt')).toBeNull()
  })

  it('names ItemRemove and Clear with their text, aria-label or aria-labelledby when they have one', async () => {
    const container = mount(() =>
      h(FileUpload.Root, { defaultValue: [file('a.txt')] }, () => [
        h(FileUpload.List, null, (item: File) =>
          h(FileUpload.Item, { file: item }, () => [
            h(FileUpload.ItemRemove, { 'data-testid': 'text' }, () => 'Delete'),
            h(FileUpload.ItemRemove, { 'data-testid': 'label', 'aria-label': 'Mine' }),
            h(FileUpload.ItemRemove, { 'data-testid': 'icon' }, () => h('svg')),
          ]),
        ),
        h(FileUpload.Clear, { 'data-testid': 'clear-text' }, () => 'Empty it'),
        h(FileUpload.Clear, { 'data-testid': 'clear-icon' }, () => h('svg')),
        h(FileUpload.Clear, { 'data-testid': 'clear-by', 'aria-labelledby': 'other' }),
      ]),
    )
    await settle()
    expect(byId(container, 'text').hasAttribute('aria-label')).toBe(false)
    expect(byId(container, 'label').getAttribute('aria-label')).toBe('Mine')
    expect(byId(container, 'icon').getAttribute('aria-label')).toBe('Remove a.txt')
    expect(byId(container, 'clear-text').hasAttribute('aria-label')).toBe(false)
    expect(byId(container, 'clear-icon').getAttribute('aria-label')).toBe('Remove all files')
    expect(byId(container, 'clear-by').hasAttribute('aria-label')).toBe(false)
    expect(byId(container, 'clear-by').getAttribute('aria-labelledby')).toBe('other')
  })

  it('reads the text of a component child that renders its own text', async () => {
    const Label = { render: () => 'From a component' }
    const container = mount(() =>
      h(FileUpload.Root, { defaultValue: [file('a.txt')] }, () =>
        h(FileUpload.Clear, { 'data-testid': 'clear' }, () => h(Label)),
      ),
    )
    await settle()
    expect(byId(container, 'clear').textContent).toBe('From a component')
    expect(byId(container, 'clear').hasAttribute('aria-label')).toBe(false)
  })

  it('clears the files and the rejections with Clear, which stays focusable while empty', async () => {
    const valueChange = vi.fn()
    const container = mount(() =>
      root({ defaultValue: [file('a.txt')], multiple: true, onValueChange: valueChange }),
    )
    await settle()
    const clear = byId(container, 'clear')
    expect(clear.hasAttribute('data-disabled')).toBe(false)
    clear.click()
    await settle()
    expect(valueChange.mock.calls[0][0]).toEqual([])
    expect(valueChange.mock.calls[0][1].reason).toBe('clear-press')
    expect(byId(container, 'clear').hasAttribute('data-disabled')).toBe(true)
    expect(byId(container, 'clear').getAttribute('aria-disabled')).toBe('true')
    expect(byId(container, 'clear').hasAttribute('disabled')).toBe(false)
    valueChange.mockClear()
    byId(container, 'clear').click()
    await settle()
    expect(valueChange).not.toHaveBeenCalled()
  })

  it('disables Clear natively with focusableWhenDisabled false', async () => {
    const container = mount(() =>
      h(FileUpload.Root, null, () =>
        h(
          FileUpload.Clear,
          { 'data-testid': 'clear', focusableWhenDisabled: false },
          () => 'Clear',
        ),
      ),
    )
    await settle()
    expect(byId(container, 'clear').hasAttribute('disabled')).toBe(true)
    expect(byId(container, 'clear').hasAttribute('aria-disabled')).toBe(false)
  })

  it('adds files dropped on a Dropzone and shows the drag state while files are over it', async () => {
    const valueChange = vi.fn()
    const container = mount(() => root({ onValueChange: valueChange }))
    await settle()
    const zone = byId(container, 'zone')
    zone.dispatchEvent(dragEvent('dragenter'))
    await settle()
    expect(zone.hasAttribute('data-dragging')).toBe(true)
    expect(byId(container, 'root').hasAttribute('data-dragging')).toBe(true)
    zone.dispatchEvent(dragEvent('dragleave'))
    await settle()
    expect(zone.hasAttribute('data-dragging')).toBe(false)
  })

  it('adds files pasted into the Root', async () => {
    const valueChange = vi.fn()
    const container = mount(() => root({ onValueChange: valueChange }))
    await settle()
    const pasted = file('pasted.png', 'image/png')
    const event = Object.assign(new Event('paste', { bubbles: true, cancelable: true }), {
      clipboardData: { files: [pasted], items: [], types: ['Files'] },
    })
    byId(container, 'zone').dispatchEvent(event)
    await settle()
    expect(valueChange.mock.calls[0]?.[1].reason).toBe('input-paste')
    expect(valueChange.mock.calls[0]?.[0]).toEqual([pasted])
  })

  it('makes an object URL for an image once and revokes it with the item', async () => {
    const create = vi.fn(() => PIXEL)
    const revoke = vi.fn()
    const original = { create: URL.createObjectURL, revoke: URL.revokeObjectURL }
    URL.createObjectURL = create
    URL.revokeObjectURL = revoke
    cleanups.push(() => {
      URL.createObjectURL = original.create
      URL.revokeObjectURL = original.revoke
    })
    const value = ref<File[]>([file('pic.png', 'image/png'), file('doc.txt')])
    const container = mount(() =>
      h(
        FileUpload.Root,
        {
          multiple: true,
          value: value.value,
          'onUpdate:value': (next: File[]) => (value.value = next),
        },
        () =>
          h(FileUpload.List, null, (item: File) =>
            h(FileUpload.Item, { file: item }, () =>
              h(FileUpload.ItemPreview, { 'data-testid': `preview-${item.name}`, alt: 'Preview' }),
            ),
          ),
      ),
    )
    await settle()
    const preview = byId(container, 'preview-pic.png') as HTMLImageElement
    expect(preview.tagName).toBe('IMG')
    expect(preview.getAttribute('src')).toBe(PIXEL)
    expect(preview.getAttribute('alt')).toBe('Preview')
    expect(['loading', 'loaded']).toContain(preview.getAttribute('data-status'))
    expect(byId(container, 'preview-doc.txt')).toBeNull()
    expect(create).toHaveBeenCalledTimes(1)
    preview.dispatchEvent(new Event('load'))
    await settle()
    expect(byId(container, 'preview-pic.png').getAttribute('data-status')).toBe('loaded')
    byId(container, 'preview-pic.png').dispatchEvent(new Event('error'))
    await settle()
    expect(byId(container, 'preview-pic.png')).toBeNull()
    value.value = []
    await settle()
    expect(revoke).toHaveBeenCalledWith(PIXEL)
  })

  it('renders an empty alt by default', async () => {
    URL.createObjectURL = () => PIXEL
    cleanups.push(() => delete (URL as { createObjectURL?: unknown }).createObjectURL)
    const container = mount(() =>
      h(FileUpload.Root, { defaultValue: [file('pic.png', 'image/png')] }, () =>
        h(FileUpload.List, null, (item: File) =>
          h(FileUpload.Item, { file: item }, () =>
            h(FileUpload.ItemPreview, { 'data-testid': 'preview' }),
          ),
        ),
      ),
    )
    await settle()
    expect(byId(container, 'preview').getAttribute('alt')).toBe('')
  })

  it('shows the Item status as data-status and takes the item state in its slot', async () => {
    const container = mount(() =>
      h(FileUpload.Root, { defaultValue: [file('a.txt')] }, () =>
        h(FileUpload.List, null, (item: File) =>
          h(
            FileUpload.Item,
            { file: item, status: 'uploading', 'data-testid': 'item' },
            (slot: { name: string; status: string }) => `${slot.name}:${slot.status}`,
          ),
        ),
      ),
    )
    await settle()
    expect(byId(container, 'item').getAttribute('data-status')).toBe('uploading')
    expect(byId(container, 'item').textContent).toBe('a.txt:uploading')
  })

  it('names the Dropzone with the Field label, describes it and marks the Field filled', async () => {
    const container = mount(() =>
      h(Field.Root, { name: 'docs' }, () => [
        h(Field.Label, { 'data-testid': 'label' }, () => 'Documents'),
        h(FileUpload.Root, { 'data-testid': 'root' }, () => [
          h(FileUpload.Dropzone, { 'data-testid': 'zone' }, () => 'Drop'),
        ]),
        h(Field.Description, { 'data-testid': 'description' }, () => 'PDF only'),
      ]),
    )
    await settle()
    const label = byId(container, 'label')
    const zone = byId(container, 'zone')
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
    expect(label.getAttribute('for')).toBe(input.id)
    expect(zone.getAttribute('aria-labelledby')).toBe(`${label.id} ${zone.id}`)
    expect(zone.getAttribute('aria-describedby')).toContain(byId(container, 'description').id)
    expect(input.name).toBe('docs')
    pick(container, [file('a.txt')])
    await settle()
    expect(byId(container, 'root').hasAttribute('data-filled')).toBe(true)
    expect(byId(container, 'root').hasAttribute('data-dirty')).toBe(true)
    expect(zone.hasAttribute('data-filled')).toBe(true)
  })

  it('gives the file input to inputRef as a function and as a { current } object', async () => {
    const fn = vi.fn()
    const object = { current: null as HTMLInputElement | null }
    const container = mount(() => h('div', [root({ inputRef: fn }), root({ inputRef: object })]))
    await settle()
    const inputs = container.querySelectorAll<HTMLInputElement>('input[type="file"]')
    expect(fn).toHaveBeenCalledWith(inputs[0])
    expect(object.current).toBe(inputs[1])
  })

  it('exposes the Root element as $el', async () => {
    const rootRef = ref<{ $el: Element } | null>(null)
    const container = mount(() =>
      h(FileUpload.Root, { ref: rootRef, 'data-testid': 'root' }, () =>
        h(FileUpload.Dropzone, null, () => 'Drop'),
      ),
    )
    await settle()
    expect(rootRef.value!.$el).toBe(byId(container, 'root'))
  })

  it('passes class and attributes through and takes className, style and render', async () => {
    const container = mount(() =>
      h(
        FileUpload.Root,
        {
          'data-testid': 'root',
          'aria-label': 'Uploads',
          className: (state: { disabled: boolean }) => (state.disabled ? 'is-disabled' : 'enabled'),
          style: { color: 'red' },
        },
        () => [
          h(FileUpload.Dropzone, {
            'data-testid': 'zone',
            'aria-label': 'Drop',
            render: (props: Record<string, unknown>, state: { dragging: boolean }) =>
              h('section', { ...props, 'data-drag-state': String(state.dragging) }),
          }),
        ],
      ),
    )
    await settle()
    const rootElement = byId(container, 'root')
    expect(rootElement.classList.contains('enabled')).toBe(true)
    expect(rootElement.getAttribute('aria-label')).toBe('Uploads')
    expect(rootElement.style.color).toBe('red')
    const zone = byId(container, 'zone')
    expect(zone.tagName).toBe('SECTION')
    expect(zone.getAttribute('data-drag-state')).toBe('false')
  })

  it('submits the input under the name with the form attribute', async () => {
    const container = mount(() =>
      h('form', { 'data-testid': 'form' }, [root({ name: 'files', form: 'other' })]),
    )
    await settle()
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
    expect(input.name).toBe('files')
    expect(input.getAttribute('form')).toBe('other')
  })

  it('warns once mounted for a Dropzone given openOnPress that contains a Trigger and one with no name', async () => {
    mount(() =>
      h(FileUpload.Root, null, () => [
        h(FileUpload.Dropzone, { openOnPress: true }, () => [
          h(FileUpload.Trigger, null, () => 'Browse'),
        ]),
      ]),
    )
    await settle()
    expect(logged()).toContain('`openOnPress`')
    clearLogs()
    mount(() => h(FileUpload.Root, null, () => h(FileUpload.Dropzone)))
    await settle()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(logged()).toContain('no accessible name')
    clearLogs()
  })

  it('throws for a part outside a Root and for an item part outside an Item', async () => {
    const errors: unknown[] = []
    const container = document.createElement('div')
    document.body.append(container)
    const app = createApp({ render: () => h(FileUpload.Dropzone) })
    app.config.errorHandler = (error) => void errors.push(error)
    app.mount(container)
    cleanups.push(() => (app.unmount(), container.remove()))
    expect(String(errors[0])).toContain('FileUploadRootContext is missing')

    const inner: unknown[] = []
    const second = document.createElement('div')
    document.body.append(second)
    const other = createApp({
      render: () => h(FileUpload.Root, null, () => h(FileUpload.ItemName)),
    })
    other.config.errorHandler = (error) => void inner.push(error)
    other.mount(second)
    cleanups.push(() => (other.unmount(), second.remove()))
    expect(String(inner[0])).toMatch(/FileUploadItemContext is missing/)
    clearLogs()
  })

  it('renders on the server and hydrates without a log', async () => {
    const valueChange = vi.fn()
    const render = () =>
      h(
        FileUpload.Root,
        {
          name: 'files',
          multiple: true,
          defaultValue: [file('report.pdf', 'application/pdf', 12)],
          onValueChange: valueChange,
          'data-testid': 'root',
        },
        () => [
          h(FileUpload.Dropzone, null, () => [
            'Drag files here',
            h(FileUpload.Trigger, null, () => 'Browse'),
          ]),
          list(),
          h(FileUpload.Clear),
        ],
      )
    const html = await renderToString(createSSRApp({ render }))
    expect(html).toContain('type="file"')
    expect(html).toContain('role="status"')
    expect(html).toContain('report.pdf')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render })
    app.mount(container)
    cleanups.push(() => (app.unmount(), container.remove()))
    await settle()
    pick(container, [file('next.txt')])
    await settle()
    expect(valueChange.mock.calls[0][0].map((entry: File) => entry.name)).toEqual([
      'report.pdf',
      'next.txt',
    ])
    expect(byId(container, 'item-next.txt')).not.toBeNull()
  })
})
