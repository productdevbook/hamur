import { Errored, createSignal, flush } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { render } from '@solidjs/testing-library'
import { reset } from '@hamur/ui-utils/warn'
import { vi } from 'vitest'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { FileUpload } from '../src/file-upload'

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 10))
  flush()
}
const q = (container: Element, id: string) =>
  container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
const click = async (element: HTMLElement) => {
  element.click()
  await settle()
}
const key = async (element: Element, name: string, init: KeyboardEventInit = {}) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
  await settle()
}

const txt = (name: string, size = 1) =>
  new File(['x'.repeat(size)], name, { type: 'text/plain', lastModified: 1 })
const PNG = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  ),
  (char) => char.charCodeAt(0),
)
const png = (name: string) => new File([PNG], name, { type: 'image/png', lastModified: 1 })

const pick = async (container: Element, files: File[]) => {
  const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
  Object.defineProperty(input, 'files', { value: files, configurable: true, writable: true })
  input.dispatchEvent(new Event('change', { bubbles: true }))
  await settle()
}
const transfer = (files: File[]) => ({
  types: ['Files'],
  files,
  items: files.map((file) => ({ kind: 'file', type: file.type, getAsFile: () => file })),
  dropEffect: 'none',
})
const drag = async (element: Element, type: string, files: File[]) => {
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'dataTransfer', { value: transfer(files) })
  element.dispatchEvent(event)
  await settle()
  return event
}
const paste = async (element: Element, files: File[]) => {
  const event = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', { value: transfer(files) })
  element.dispatchEvent(event)
  await settle()
  return event
}
const names = (container: Element) =>
  [...container.querySelectorAll('[data-testid="name"]')].map((element) => element.textContent)

function items(extra?: () => JSX.Element) {
  return (
    <FileUpload.List data-testid="list">
      {(file: File, index: () => number) => (
        <FileUpload.Item data-testid="item" file={file} status="done">
          <FileUpload.ItemName data-testid="name" />
          <FileUpload.ItemSize data-testid="size" />
          <span data-testid="position">{index()}</span>
          <FileUpload.ItemRemove data-testid="remove" />
          {extra?.()}
        </FileUpload.Item>
      )}
    </FileUpload.List>
  )
}

function upload(rootProps: Record<string, unknown> = {}, content?: () => JSX.Element) {
  return (
    <FileUpload.Root data-testid="root" {...rootProps}>
      {content ? (
        content()
      ) : (
        <>
          <FileUpload.Dropzone data-testid="dropzone">Drop files</FileUpload.Dropzone>
          {items()}
          <FileUpload.Clear data-testid="clear">Clear</FileUpload.Clear>
        </>
      )}
    </FileUpload.Root>
  )
}

const message = (node: () => JSX.Element) => {
  const { container, unmount } = render(() => (
    <Errored fallback={(error) => String((error() as Error).message)}>{node()}</Errored>
  ))
  flush()
  const text = container.textContent
  unmount()
  return text
}

describe('FileUpload idioms', () => {
  beforeEach(() => {
    reset()
  })

  it('renders the Root without an id or role, the Dropzone as a button, the file input and the status region', async () => {
    const { container } = render(() => upload())
    await settle()
    const root = q(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.hasAttribute('role')).toBe(false)
    expect(root.id).toBe('')
    const zone = q(container, 'dropzone')
    expect(zone.tagName).toBe('DIV')
    expect(zone.getAttribute('role')).toBe('button')
    expect(zone.getAttribute('tabindex')).toBe('0')
    expect(zone.id).toMatch(/^base-ui-/)
    expect(zone.hasAttribute('aria-labelledby')).toBe(false)
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
    expect(input.getAttribute('tabindex')).toBe('-1')
    expect(input.getAttribute('aria-hidden')).toBe('true')
    expect(input.parentElement).toBe(root)
    const status = input.nextElementSibling as HTMLElement
    expect(status.getAttribute('role')).toBe('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.parentElement).toBe(root)
    expect(q(container, 'list').tagName).toBe('UL')
    expect(q(container, 'list').hasAttribute('data-empty')).toBe(true)
    expect(q(container, 'clear').tagName).toBe('BUTTON')
  })

  it('gives the file input the Root attributes', async () => {
    const { container } = render(() =>
      upload({
        name: 'docs',
        form: 'f1',
        accept: '.pdf,image/*',
        multiple: true,
        capture: 'user',
        directory: true,
        required: true,
        id: 'file-input',
      }),
    )
    await settle()
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
    expect(input.id).toBe('file-input')
    expect(input.getAttribute('name')).toBe('docs')
    expect(input.getAttribute('form')).toBe('f1')
    expect(input.getAttribute('accept')).toBe('.pdf,image/*')
    expect(input.multiple).toBe(true)
    expect(input.getAttribute('capture')).toBe('user')
    expect(input.hasAttribute('webkitdirectory')).toBe(true)
    expect(input.required).toBe(true)
    expect(q(container, 'root').hasAttribute('data-required')).toBe(true)
    expect(q(container, 'root').id).toBe('')
  })

  it('adds the picked files with the reason and the files added, and replaces the file without multiple', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => upload({ onValueChange }))
    await settle()
    const a = txt('a.txt')
    const b = txt('b.txt')
    await pick(container, [a])
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toEqual([a])
    expect(onValueChange.mock.calls[0][1].reason).toBe('input-change')
    expect(onValueChange.mock.calls[0][1].added).toEqual([a])
    expect(names(container)).toEqual(['a.txt'])
    await pick(container, [b])
    expect(onValueChange.mock.calls[1][0]).toEqual([b])
    expect(onValueChange.mock.calls[1][1].removed).toEqual([a])
    expect(names(container)).toEqual(['b.txt'])
    expect(q(container, 'root').hasAttribute('data-max-reached')).toBe(false)
  })

  it('keeps files with multiple and stops at maxFiles, rejecting the rest', async () => {
    const onFileReject = vi.fn()
    const { container } = render(() => upload({ multiple: true, maxFiles: 2, onFileReject }))
    await settle()
    await pick(container, [txt('a.txt'), txt('b.txt'), txt('c.txt')])
    expect(names(container)).toEqual(['a.txt', 'b.txt'])
    expect(q(container, 'root').hasAttribute('data-max-reached')).toBe(true)
    expect(onFileReject).toHaveBeenCalledTimes(1)
    expect(onFileReject.mock.calls[0][0]).toHaveLength(1)
    expect(onFileReject.mock.calls[0][0][0].file.name).toBe('c.txt')
    expect(onFileReject.mock.calls[0][1].reason).toBe('input-change')
  })

  it('follows a controlled value and a canceled change goes nowhere', async () => {
    const [value, setValue] = createSignal<File[]>([txt('a.txt')])
    const onValueChange = vi.fn((_: File[], details: { cancel(): void }) => details.cancel())
    const { container } = render(() =>
      upload({
        multiple: true,
        get value() {
          return value()
        },
        onValueChange,
      }),
    )
    await settle()
    expect(names(container)).toEqual(['a.txt'])
    await pick(container, [txt('b.txt')])
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(names(container)).toEqual(['a.txt'])
    setValue([txt('a.txt'), txt('z.txt')])
    await settle()
    expect(names(container)).toEqual(['a.txt', 'z.txt'])
  })

  it('starts at defaultValue', async () => {
    const { container } = render(() => upload({ defaultValue: [txt('start.txt')] }))
    await settle()
    expect(names(container)).toEqual(['start.txt'])
    expect(q(container, 'list').hasAttribute('data-empty')).toBe(false)
  })

  it('calls the List function child once per file with an index accessor, and removes an Item with its file', async () => {
    const { container } = render(() =>
      upload({ multiple: true, defaultValue: [txt('a.txt'), txt('b.txt'), txt('c.txt')] }),
    )
    await settle()
    expect(
      [...container.querySelectorAll('[data-testid="position"]')].map((e) => e.textContent),
    ).toEqual(['0', '1', '2'])
    const removes = container.querySelectorAll<HTMLElement>('[data-testid="remove"]')
    await click(removes[1])
    expect(names(container)).toEqual(['a.txt', 'c.txt'])
    expect(
      [...container.querySelectorAll('[data-testid="position"]')].map((e) => e.textContent),
    ).toEqual(['0', '1'])
  })

  it('renders static List children', async () => {
    const { container } = render(() =>
      upload({}, () => (
        <FileUpload.List data-testid="list">
          <FileUpload.Item data-testid="item" file={txt('fixed.txt')}>
            <FileUpload.ItemName data-testid="name" />
          </FileUpload.Item>
        </FileUpload.List>
      )),
    )
    await settle()
    expect(q(container, 'item').tagName).toBe('LI')
    expect(names(container)).toEqual(['fixed.txt'])
  })

  it('gives an Item its status and state, and the name, the size and children as a function of them', async () => {
    const { container } = render(() =>
      upload({ defaultValue: [txt('report.txt', 1500)] }, () => (
        <FileUpload.List data-testid="list">
          {(file: File) => (
            <FileUpload.Item
              data-testid="item"
              file={file}
              status="uploading"
              className={(state: { name: string; status?: string }) =>
                `${state.name}-${state.status}`
              }
            >
              <FileUpload.ItemName data-testid="name">custom</FileUpload.ItemName>
              <FileUpload.ItemSize data-testid="size">
                {(formatted: string, bytes: number) => `${formatted}|${bytes}`}
              </FileUpload.ItemSize>
              <FileUpload.ItemSize data-testid="size2" />
            </FileUpload.Item>
          )}
        </FileUpload.List>
      )),
    )
    await settle()
    const item = q(container, 'item')
    expect(item.getAttribute('data-status')).toBe('uploading')
    expect(item.className).toBe('report.txt-uploading')
    expect(q(container, 'name').textContent).toBe('custom')
    expect(q(container, 'size').textContent).toBe('1.5 kB|1500')
    expect(q(container, 'size').tagName).toBe('SPAN')
    expect(q(container, 'size2').textContent).toBe('1.5 kB')
  })

  it('names an ItemRemove after the file, takes the author name, and removes with the reason', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() =>
      upload({ defaultValue: [txt('a.txt')], onValueChange }, () => (
        <FileUpload.List data-testid="list">
          {(file: File) => (
            <FileUpload.Item file={file}>
              <FileUpload.ItemRemove data-testid="remove" />
              <FileUpload.ItemRemove data-testid="named" aria-label="Drop it" />
              <FileUpload.ItemRemove data-testid="text">Delete</FileUpload.ItemRemove>
            </FileUpload.Item>
          )}
        </FileUpload.List>
      )),
    )
    await settle()
    expect(q(container, 'remove').getAttribute('aria-label')).toBe('Remove a.txt')
    expect(q(container, 'named').getAttribute('aria-label')).toBe('Drop it')
    expect(q(container, 'text').hasAttribute('aria-label')).toBe(false)
    expect(q(container, 'remove').tagName).toBe('BUTTON')
    expect(q(container, 'remove').getAttribute('type')).toBe('button')
    await click(q(container, 'remove'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toEqual([])
    expect(onValueChange.mock.calls[0][1].reason).toBe('item-remove-press')
    expect(container.querySelectorAll('li')).toHaveLength(0)
  })

  it('moves focus to the next remove button after a removal', async () => {
    const { container } = render(() =>
      upload({ multiple: true, defaultValue: [txt('a.txt'), txt('b.txt')] }),
    )
    await settle()
    const removes = container.querySelectorAll<HTMLElement>('[data-testid="remove"]')
    removes[0].focus()
    await click(removes[0])
    await settle()
    expect(document.activeElement).toBe(container.querySelector('[data-testid="remove"]'))
    expect(container.querySelectorAll('[data-testid="remove"]')).toHaveLength(1)
  })

  it('shows a rejection in a rejected List with its error text, dismissed by its remove button', async () => {
    const onFileReject = vi.fn()
    const { container } = render(() =>
      upload({ maxSize: 5, onFileReject }, () => (
        <>
          <FileUpload.Dropzone data-testid="dropzone">Drop</FileUpload.Dropzone>
          <FileUpload.List rejected data-testid="rejected">
            {(file: File) => (
              <FileUpload.Item file={file} data-testid="reject-item">
                <FileUpload.ItemName data-testid="name" />
                <FileUpload.ItemError data-testid="error" />
                <FileUpload.ItemRemove data-testid="remove" />
              </FileUpload.Item>
            )}
          </FileUpload.List>
        </>
      )),
    )
    await settle()
    expect(q(container, 'rejected').hasAttribute('data-empty')).toBe(true)
    expect(q(container, 'rejected').hasAttribute('data-rejected')).toBe(true)
    await pick(container, [txt('big.txt', 50)])
    expect(onFileReject).toHaveBeenCalledTimes(1)
    expect(names(container)).toEqual(['big.txt'])
    expect(q(container, 'reject-item').hasAttribute('data-rejected')).toBe(true)
    const error = q(container, 'error')
    expect(error.tagName).toBe('SPAN')
    expect(error.textContent).not.toBe('')
    expect(error.id).toMatch(/^base-ui-/)
    const remove = q(container, 'remove')
    expect(remove.getAttribute('aria-label')).toBe('Dismiss big.txt')
    expect(remove.getAttribute('aria-describedby')).toBe(error.id)
    await click(remove)
    expect(container.querySelectorAll('li')).toHaveLength(0)
  })

  it('gives ItemError a function child of the errors, and renders nothing for a file without errors', async () => {
    const { container } = render(() =>
      upload({ maxSize: 5, defaultValue: [txt('ok.txt', 1)] }, () => (
        <>
          <FileUpload.List>
            {(file: File) => (
              <FileUpload.Item file={file}>
                <FileUpload.ItemError data-testid="none" />
              </FileUpload.Item>
            )}
          </FileUpload.List>
          <FileUpload.List rejected>
            {(file: File) => (
              <FileUpload.Item file={file}>
                <FileUpload.ItemError data-testid="codes">
                  {(errors: readonly { code: string }[]) => errors.map((e) => e.code).join(',')}
                </FileUpload.ItemError>
              </FileUpload.Item>
            )}
          </FileUpload.List>
        </>
      )),
    )
    await settle()
    expect(q(container, 'none')).toBeNull()
    await pick(container, [txt('big.txt', 50)])
    expect(q(container, 'codes').textContent).toBe('file-too-large')
  })

  it('empties the value and the rejections from the Clear, which is disabled with nothing to clear', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => upload({ multiple: true, onValueChange }))
    await settle()
    const clear = q(container, 'clear') as HTMLButtonElement
    expect(clear.hasAttribute('data-disabled')).toBe(true)
    expect(clear.disabled).toBe(false)
    expect(clear.getAttribute('aria-disabled')).toBe('true')
    await pick(container, [txt('a.txt'), txt('b.txt')])
    expect(clear.hasAttribute('data-disabled')).toBe(false)
    await click(clear)
    expect(onValueChange).toHaveBeenCalledTimes(2)
    expect(onValueChange.mock.calls[1][0]).toEqual([])
    expect(onValueChange.mock.calls[1][1].reason).toBe('clear-press')
    expect(onValueChange.mock.calls[1][1].removed).toHaveLength(2)
    expect(names(container)).toEqual([])
  })

  it('disables a Clear that is not focusable when disabled, and marks the focusable one aria-disabled when the upload is disabled', async () => {
    const { container } = render(() =>
      upload({ disabled: true, defaultValue: [txt('a.txt')] }, () => (
        <>
          <FileUpload.Clear data-testid="clear" />
          <FileUpload.Clear data-testid="plain" focusableWhenDisabled={false} />
        </>
      )),
    )
    await settle()
    expect(q(container, 'clear').getAttribute('aria-disabled')).toBe('true')
    expect((q(container, 'plain') as HTMLButtonElement).disabled).toBe(true)
    expect(q(container, 'root').hasAttribute('data-disabled')).toBe(true)
    expect(container.querySelector<HTMLInputElement>('input[type="file"]')!.disabled).toBe(true)
  })

  it('opens the picker from the Dropzone press and keys, and not while disabled', async () => {
    const { container } = render(() => upload())
    await settle()
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
    const open = vi.spyOn(input, 'click').mockImplementation(() => {})
    const zone = q(container, 'dropzone')
    await click(zone)
    expect(open).toHaveBeenCalledTimes(1)
    await key(zone, 'Enter')
    expect(open).toHaveBeenCalledTimes(2)
    await key(zone, ' ')
    zone.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true, cancelable: true }))
    await settle()
    expect(open).toHaveBeenCalledTimes(3)
    const off = render(() => upload({ disabled: true }))
    await settle()
    const offZone = q(off.container, 'dropzone')
    const offInput = off.container.querySelector<HTMLInputElement>('input[type="file"]')!
    const offOpen = vi.spyOn(offInput, 'click').mockImplementation(() => {})
    expect(offZone.getAttribute('aria-disabled')).toBe('true')
    expect(offZone.hasAttribute('data-disabled')).toBe(true)
    await click(offZone)
    expect(offOpen).not.toHaveBeenCalled()
  })

  it('keeps a read-only Dropzone focusable, and neither opens the picker nor accepts files', async () => {
    const { container } = render(() => upload({ readOnly: true }))
    await settle()
    const zone = q(container, 'dropzone')
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
    const open = vi.spyOn(input, 'click').mockImplementation(() => {})
    expect(zone.getAttribute('aria-disabled')).toBe('true')
    expect(zone.getAttribute('tabindex')).toBe('0')
    expect(zone.hasAttribute('data-readonly')).toBe(true)
    expect(q(container, 'root').hasAttribute('data-readonly')).toBe(true)
    await click(zone)
    expect(open).not.toHaveBeenCalled()
    const event = await drag(zone, 'drop', [txt('a.txt')])
    expect(names(container)).toEqual([])
    expect(event.defaultPrevented).toBe(true)
  })

  it('is not a button with openOnPress false, and is not a button with a Trigger inside, which is then the control', async () => {
    const { container } = render(() =>
      upload({}, () => (
        <>
          <FileUpload.Dropzone data-testid="passive" openOnPress={false}>
            Drop
          </FileUpload.Dropzone>
          <FileUpload.Dropzone data-testid="holder">
            <FileUpload.Trigger data-testid="trigger">Browse</FileUpload.Trigger>
          </FileUpload.Dropzone>
        </>
      )),
    )
    await settle()
    const passive = q(container, 'passive')
    expect(passive.hasAttribute('role')).toBe(false)
    expect(passive.hasAttribute('tabindex')).toBe(false)
    const holder = q(container, 'holder')
    expect(holder.hasAttribute('role')).toBe(false)
    const trigger = q(container, 'trigger')
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.getAttribute('type')).toBe('button')
    expect(trigger.id).toMatch(/^base-ui-/)
    expect(trigger.hasAttribute('aria-labelledby')).toBe(false)
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
    const open = vi.spyOn(input, 'click').mockImplementation(() => {})
    await click(trigger)
    expect(open).toHaveBeenCalledTimes(1)
  })

  it('opens the picker from a Trigger outside a Dropzone and names it by its text and the Field label', async () => {
    const { container } = render(() => (
      <Field.Root name="files">
        <Field.Label data-testid="label">Attachments</Field.Label>
        <FileUpload.Root data-testid="root">
          <FileUpload.Trigger data-testid="trigger">Browse</FileUpload.Trigger>
        </FileUpload.Root>
        <Field.Description data-testid="description">Up to 10 MB</Field.Description>
      </Field.Root>
    ))
    await settle()
    const trigger = q(container, 'trigger')
    const label = q(container, 'label')
    expect(trigger.getAttribute('aria-labelledby')).toBe(`${label.id} ${trigger.id}`)
    expect(trigger.getAttribute('aria-describedby')).toBe(q(container, 'description').id)
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
    expect(label.getAttribute('for')).toBe(input.id)
    expect(input.getAttribute('name')).toBe('files')
  })

  it('marks a drag over the Dropzone with data-dragging and the verdict, and clears it on leave and on drop', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => upload({ accept: 'text/plain', onValueChange }))
    await settle()
    const zone = q(container, 'dropzone')
    const root = q(container, 'root')
    expect(zone.hasAttribute('data-dragging')).toBe(false)
    await drag(zone, 'dragenter', [txt('a.txt')])
    expect(zone.hasAttribute('data-dragging')).toBe(true)
    expect(root.hasAttribute('data-dragging')).toBe(true)
    expect(zone.hasAttribute('data-drag-accept')).toBe(true)
    expect(zone.hasAttribute('data-drag-reject')).toBe(false)
    await drag(zone, 'dragleave', [txt('a.txt')])
    expect(zone.hasAttribute('data-dragging')).toBe(false)
    expect(root.hasAttribute('data-dragging')).toBe(false)
    await drag(zone, 'dragenter', [png('p.png')])
    expect(zone.hasAttribute('data-drag-reject')).toBe(true)
    expect(zone.hasAttribute('data-drag-accept')).toBe(false)
    await drag(zone, 'dragleave', [png('p.png')])
    await drag(zone, 'dragenter', [txt('a.txt')])
    const drop = await drag(zone, 'drop', [txt('a.txt')])
    expect(drop.defaultPrevented).toBe(true)
    expect(zone.hasAttribute('data-dragging')).toBe(false)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][1].reason).toBe('drop')
    expect(names(container)).toEqual(['a.txt'])
  })

  it('ignores a drop with allowDrop false, and a paste with allowPaste false', async () => {
    const { container } = render(() => upload({ allowDrop: false, allowPaste: false }))
    await settle()
    await drag(q(container, 'dropzone'), 'drop', [txt('a.txt')])
    expect(names(container)).toEqual([])
    const event = await paste(q(container, 'root'), [txt('p.txt')])
    expect(names(container)).toEqual([])
    expect(event.defaultPrevented).toBe(false)
  })

  it('adds pasted files with the input-paste reason', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => upload({ onValueChange }))
    await settle()
    const event = await paste(q(container, 'dropzone'), [txt('pasted.txt')])
    expect(event.defaultPrevented).toBe(true)
    expect(onValueChange.mock.calls[0][1].reason).toBe('input-paste')
    expect(names(container)).toEqual(['pasted.txt'])
  })

  it('shows a thumbnail of an image from an object URL, revoked when the file leaves', async () => {
    const real = typeof URL.createObjectURL === 'function'
    const created: string[] = []
    const revoked: string[] = []
    const create = URL.createObjectURL
    const revoke = URL.revokeObjectURL
    URL.createObjectURL = (file: Blob | MediaSource) => {
      const url = real ? create.call(URL, file) : `blob:test-${created.length}`
      created.push(url)
      return url
    }
    URL.revokeObjectURL = (url: string) => {
      revoked.push(url)
      if (real) revoke.call(URL, url)
    }
    try {
      const { container } = render(() =>
        upload({ defaultValue: [png('p.png'), txt('t.txt')], multiple: true }, () => (
          <FileUpload.List>
            {(file: File) => (
              <FileUpload.Item file={file}>
                <FileUpload.ItemPreview data-testid="preview" />
                <FileUpload.ItemName data-testid="name" />
                <FileUpload.ItemRemove data-testid="remove" />
              </FileUpload.Item>
            )}
          </FileUpload.List>
        )),
      )
      await settle()
      await settle()
      const previews = container.querySelectorAll<HTMLImageElement>('[data-testid="preview"]')
      expect(previews).toHaveLength(1)
      const preview = previews[0]
      expect(preview.tagName).toBe('IMG')
      expect(preview.getAttribute('alt')).toBe('')
      expect(preview.getAttribute('src')).toBe(created[0])
      expect(['loading', 'loaded']).toContain(preview.getAttribute('data-status'))
      expect(created).toHaveLength(1)
      await click(container.querySelectorAll<HTMLElement>('[data-testid="remove"]')[0])
      expect(revoked).toEqual([created[0]])
      expect(container.querySelectorAll('[data-testid="preview"]')).toHaveLength(0)
    } finally {
      URL.createObjectURL = create
      URL.revokeObjectURL = revoke
    }
  })

  it('removes a thumbnail whose image fails to load, and takes the author alt', async () => {
    const create = URL.createObjectURL
    const revoke = URL.revokeObjectURL
    URL.createObjectURL = () => 'blob:missing'
    URL.revokeObjectURL = () => {}
    try {
      const { container } = render(() =>
        upload({ defaultValue: [png('p.png')] }, () => (
          <FileUpload.List>
            {(file: File) => (
              <FileUpload.Item file={file}>
                <FileUpload.ItemPreview data-testid="preview" alt="Preview of p.png" />
              </FileUpload.Item>
            )}
          </FileUpload.List>
        )),
      )
      await settle()
      await settle()
      const preview = q(container, 'preview') as HTMLImageElement | null
      if (preview) {
        expect(preview.getAttribute('alt')).toBe('Preview of p.png')
        preview.dispatchEvent(new Event('error'))
        await settle()
      }
      expect(q(container, 'preview')).toBeNull()
    } finally {
      URL.createObjectURL = create
      URL.revokeObjectURL = revoke
    }
  })

  it('is the control of its Field: the label names the Dropzone, the file is the Field value, and it is dirty and filled', async () => {
    const { container } = render(() => (
      <Field.Root data-testid="field" name="files">
        <Field.Label data-testid="label">Attachments</Field.Label>
        <FileUpload.Root data-testid="root">
          <FileUpload.Dropzone data-testid="dropzone">Drop files</FileUpload.Dropzone>
          {items()}
        </FileUpload.Root>
        <Field.Description data-testid="description">Up to 10 MB</Field.Description>
      </Field.Root>
    ))
    await settle()
    const zone = q(container, 'dropzone')
    const label = q(container, 'label')
    expect(zone.getAttribute('aria-labelledby')).toBe(`${label.id} ${zone.id}`)
    expect(zone.getAttribute('aria-describedby')).toBe(q(container, 'description').id)
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
    expect(label.getAttribute('for')).toBe(input.id)
    expect(input.getAttribute('name')).toBe('files')
    expect(q(container, 'root').hasAttribute('data-filled')).toBe(false)
    expect(q(container, 'root').hasAttribute('data-dirty')).toBe(false)
    await pick(container, [txt('a.txt')])
    expect(q(container, 'root').hasAttribute('data-filled')).toBe(true)
    expect(q(container, 'root').hasAttribute('data-dirty')).toBe(true)
    expect(zone.hasAttribute('data-dirty')).toBe(true)
    zone.focus()
    await settle()
    expect(q(container, 'root').hasAttribute('data-focused')).toBe(true)
    zone.blur()
    await settle()
    expect(q(container, 'root').hasAttribute('data-touched')).toBe(true)
    expect(zone.hasAttribute('data-touched')).toBe(true)
  })

  it('takes disabled from its Field', async () => {
    const { container } = render(() => (
      <Field.Root disabled>
        <FileUpload.Root data-testid="root">
          <FileUpload.Dropzone data-testid="dropzone">Drop</FileUpload.Dropzone>
        </FileUpload.Root>
      </Field.Root>
    ))
    await settle()
    expect(q(container, 'root').hasAttribute('data-disabled')).toBe(true)
    expect(q(container, 'dropzone').getAttribute('aria-disabled')).toBe('true')
  })

  it('validates inside a Form and shows the Field error', async () => {
    const { container } = render(() => (
      <Form>
        <Field.Root
          name="files"
          validate={(value) => (Array.isArray(value) && value.length ? null : 'Pick one')}
        >
          <FileUpload.Root data-testid="root">
            <FileUpload.Dropzone aria-label="Files">Drop</FileUpload.Dropzone>
          </FileUpload.Root>
          <Field.Error data-testid="error" match />
        </Field.Root>
        <button type="submit" data-testid="submit" />
      </Form>
    ))
    await settle()
    await click(q(container, 'submit'))
    expect(q(container, 'error')?.textContent).toBe('Pick one')
    expect(q(container, 'root').hasAttribute('data-invalid')).toBe(true)
  })

  it('focuses the control of an invalid Form on submit', async () => {
    const { container } = render(() => (
      <Form>
        <Field.Root
          name="files"
          validate={(value) => (Array.isArray(value) && value.length ? null : 'Pick one')}
        >
          <FileUpload.Root data-testid="root">
            <FileUpload.Dropzone data-testid="dropzone" aria-label="Files">
              Drop
            </FileUpload.Dropzone>
          </FileUpload.Root>
        </Field.Root>
        <button type="submit" data-testid="submit" />
      </Form>
    ))
    await settle()
    await click(q(container, 'submit'))
    expect(document.activeElement).toBe(q(container, 'dropzone'))
  })

  it('grows the file input to one pixel when the browser reports it invalid', async () => {
    const { container } = render(() => upload({ required: true }))
    await settle()
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
    input.dispatchEvent(new Event('invalid', { cancelable: true }))
    await settle()
    expect(input.style.width).toBe('1px')
    expect(input.style.height).toBe('1px')
  })

  it('warns when nativeButton does not match the element a Trigger, an ItemRemove or a Clear renders', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(() =>
      upload({ defaultValue: [txt('a.txt')] }, () => (
        <>
          <FileUpload.Trigger nativeButton={false}>Browse</FileUpload.Trigger>
          <FileUpload.Clear nativeButton={false}>Clear</FileUpload.Clear>
          <FileUpload.List>
            {(file: File) => (
              <FileUpload.Item file={file}>
                <FileUpload.ItemRemove nativeButton={false}>Remove</FileUpload.ItemRemove>
              </FileUpload.Item>
            )}
          </FileUpload.List>
        </>
      )),
    )
    await settle()
    const texts = errorSpy.mock.calls.map((call) => String(call[0]))
    errorSpy.mockRestore()
    expect(texts.filter((text) => text.includes('nativeButton'))).toHaveLength(3)
  })

  it('gives a function child of the Root its state, and keeps the file input while the state changes', async () => {
    const { container } = render(() => (
      <FileUpload.Root>
        {(state: { dragging: boolean }) => (
          <FileUpload.Dropzone data-testid="dropzone" data-seen={String(state.dragging)}>
            Drop
          </FileUpload.Dropzone>
        )}
      </FileUpload.Root>
    ))
    await settle()
    const input = container.querySelector('input[type="file"]')
    expect(input).not.toBeNull()
    expect(q(container, 'dropzone').getAttribute('data-seen')).toBe('false')
    await drag(q(container, 'dropzone'), 'dragenter', [txt('a.txt')])
    expect(q(container, 'dropzone').getAttribute('data-seen')).toBe('true')
    expect(container.querySelector('input[type="file"]')).toBe(input)
    expect(container.querySelectorAll('[role="status"]')).toHaveLength(1)
  })

  it('gives className, style and render a function of the part state, and an author render keeps the attributes', async () => {
    const { container } = render(() =>
      upload(
        {
          className: (state: { dragging: boolean; filled: boolean }) =>
            `root-${state.dragging}-${state.filled}`,
        },
        () => (
          <>
            <FileUpload.Dropzone
              data-testid="dropzone"
              style={(state: { dragging: boolean }) => ({
                opacity: state.dragging ? '0.5' : '1',
              })}
              render={(props: Record<string, unknown>, state: { dragging: boolean }) => (
                <section {...props} data-rendered={String(state.dragging)} />
              )}
            >
              Drop
            </FileUpload.Dropzone>
            <FileUpload.List data-testid="list">
              {(file: File) => (
                <FileUpload.Item file={file}>
                  <FileUpload.ItemName data-testid="name" />
                </FileUpload.Item>
              )}
            </FileUpload.List>
          </>
        ),
      ),
    )
    await settle()
    const root = q(container, 'root')
    expect(root.className).toBe('root-false-false')
    const zone = q(container, 'dropzone')
    expect(zone.tagName).toBe('SECTION')
    expect(zone.getAttribute('role')).toBe('button')
    expect(zone.getAttribute('data-rendered')).toBe('false')
    expect(zone.style.opacity).toBe('1')
    await drag(zone, 'dragenter', [txt('a.txt')])
    expect(zone.getAttribute('data-rendered')).toBe('true')
    expect(root.className).toBe('root-true-false')
    expect(zone.style.opacity).toBe('0.5')
  })

  it('keeps the author attributes, handlers, refs and inputRef', async () => {
    let rootElement: HTMLElement | undefined
    let zoneElement: HTMLElement | undefined
    let inputElement: HTMLInputElement | null = null
    const inputRef = { current: null as HTMLInputElement | null }
    const onClick = vi.fn()
    const onDragEnter = vi.fn()
    const onPaste = vi.fn()
    const onKeyDown = vi.fn()
    const handler = vi.fn()
    const { container } = render(() => (
      <FileUpload.Root
        data-testid="root"
        data-extra="x"
        ref={(element: HTMLElement) => (rootElement = element)}
        onPaste={onPaste}
        inputRef={[(element: HTMLInputElement | null) => (inputElement = element), inputRef]}
      >
        <FileUpload.Dropzone
          data-testid="dropzone"
          id="zone"
          aria-describedby="hint"
          ref={(element: HTMLElement) => (zoneElement = element)}
          onClick={onClick}
          onDragEnter={onDragEnter}
          onKeyDown={onKeyDown}
          onFocus={[handler, 'data']}
        >
          Drop
        </FileUpload.Dropzone>
      </FileUpload.Root>
    ))
    await settle()
    expect(rootElement).toBe(q(container, 'root'))
    expect(q(container, 'root').getAttribute('data-extra')).toBe('x')
    expect(zoneElement).toBe(q(container, 'dropzone'))
    expect(zoneElement?.id).toBe('zone')
    expect(zoneElement?.getAttribute('aria-describedby')).toBe('hint')
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
    expect(inputElement).toBe(input)
    expect(inputRef.current).toBe(input)
    vi.spyOn(input, 'click').mockImplementation(() => {})
    await click(zoneElement!)
    expect(onClick).toHaveBeenCalledTimes(1)
    await drag(zoneElement!, 'dragenter', [txt('a.txt')])
    expect(onDragEnter).toHaveBeenCalledTimes(1)
    await key(zoneElement!, 'a')
    expect(onKeyDown).toHaveBeenCalledTimes(1)
    zoneElement!.focus()
    await settle()
    expect(handler).toHaveBeenCalledTimes(1)
    expect(handler.mock.calls[0][0]).toBe('data')
    await paste(zoneElement!, [txt('p.txt')])
    expect(onPaste).toHaveBeenCalledTimes(1)
  })

  it('takes labels, and formats the status text', async () => {
    const { container } = render(() =>
      upload({ labels: { dragEnter: 'Lâchez ici' }, multiple: true }),
    )
    await settle()
    await drag(q(container, 'dropzone'), 'dragenter', [txt('a.txt')])
    await new Promise((resolve) => setTimeout(resolve, 400))
    const status = container.querySelector('[role="status"]')!
    expect(status.textContent).toBe('Lâchez ici')
  })

  it('warns when a controlled value is over maxFiles, and when a Dropzone given openOnPress holds a Trigger', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(() =>
      upload({ multiple: true, maxFiles: 1, value: [txt('a.txt'), txt('b.txt')] }, () => (
        <FileUpload.Dropzone openOnPress>
          <FileUpload.Trigger>Browse</FileUpload.Trigger>
        </FileUpload.Dropzone>
      )),
    )
    await settle()
    const texts = warnSpy.mock.calls.map((call) => String(call[0]))
    warnSpy.mockRestore()
    expect(texts.filter((text) => text.includes('maxFiles'))).toHaveLength(1)
    expect(texts.filter((text) => text.includes('openOnPress'))).toHaveLength(1)
  })

  it('warns when the control has no accessible name', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(() =>
      upload({}, () => (
        <>
          <FileUpload.Trigger />
        </>
      )),
    )
    await settle()
    const texts = warnSpy.mock.calls.map((call) => String(call[0]))
    warnSpy.mockRestore()
    expect(texts.filter((text) => text.includes('accessible name'))).toHaveLength(1)
  })

  it('throws outside a Root and outside an Item, naming the parts that need one', () => {
    for (const part of [
      () => <FileUpload.Dropzone />,
      () => <FileUpload.Trigger />,
      () => <FileUpload.List />,
      () => <FileUpload.Clear />,
    ]) {
      expect(message(part)).toBe(
        'Base UI: FileUploadRootContext is missing. FileUpload parts must be placed within <FileUpload.Root>.',
      )
    }
    for (const part of [
      () => <FileUpload.ItemName />,
      () => <FileUpload.ItemSize />,
      () => <FileUpload.ItemRemove />,
      () => <FileUpload.ItemError />,
      () => <FileUpload.ItemPreview />,
    ]) {
      expect(message(() => <FileUpload.Root>{part()}</FileUpload.Root>)).toBe(
        'Base UI: FileUploadItemContext is missing. FileUpload item parts must be placed within <FileUpload.Item>.',
      )
    }
  })
})
