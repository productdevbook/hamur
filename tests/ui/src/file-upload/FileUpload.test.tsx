import * as React from 'react'
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { FileUpload } from '@base-ui/react/file-upload'
import { Field } from '@base-ui/react/field'
import { Form } from '@base-ui/react/form'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import { cancelledReset } from '../neutral/formReset'

/**
 * The behavior tests of FileUpload. Upstream has no file upload, so this file is the spec
 * (`docs/design/log/file-upload.md`, on top of section 5 of `file-upload-research.md`, whose 5.10
 * lists the titles): it is written once in the neutral form and runs on every adapter and on the
 * React mirror.
 *
 * jsdom has no `DataTransfer` and cannot put files into a file input, so the tests that read the
 * input's `files` or the files a form submits run in a browser only.
 */

interface UploadProps {
  rootProps?: Record<string, any>
  dropzone?: boolean
  dropzoneProps?: Record<string, any>
  dropzoneContent?: any
  trigger?: 'inside' | 'outside' | null
  triggerProps?: Record<string, any>
  list?: boolean
  rejected?: boolean
  clear?: boolean
  clearProps?: Record<string, any>
  preview?: boolean
  itemStatus?: string
  removeProps?: Record<string, any>
  sizeChildren?: (formatted: string, bytes: number) => any
  errorChildren?: (errors: { code: string; message: string }[]) => any
  extra?: any
}

function Upload(props: UploadProps) {
  const {
    rootProps = {},
    dropzone = true,
    dropzoneProps = {},
    dropzoneContent,
    trigger = null,
    triggerProps = {},
    list = true,
    rejected = true,
    clear = false,
    clearProps = {},
    preview = false,
    itemStatus,
    removeProps = {},
    sizeChildren,
    errorChildren,
    extra,
  } = props
  return (
    <FileUpload.Root data-testid="root" {...rootProps}>
      {dropzone ? (
        <FileUpload.Dropzone data-testid="dropzone" {...dropzoneProps}>
          {dropzoneContent ?? 'Drag files here'}
          {trigger === 'inside' ? (
            <FileUpload.Trigger data-testid="trigger" {...triggerProps}>
              Browse
            </FileUpload.Trigger>
          ) : null}
        </FileUpload.Dropzone>
      ) : null}
      {trigger === 'outside' ? (
        <FileUpload.Trigger data-testid="trigger" {...triggerProps}>
          Browse
        </FileUpload.Trigger>
      ) : null}
      {extra}
      {list ? (
        <FileUpload.List data-testid="list">
          {(file: File) => (
            <FileUpload.Item file={file} status={itemStatus} data-testid="item">
              {preview ? <FileUpload.ItemPreview data-testid="item-preview" /> : null}
              <FileUpload.ItemName data-testid="item-name" />
              <FileUpload.ItemSize data-testid="item-size">{sizeChildren}</FileUpload.ItemSize>
              <FileUpload.ItemRemove data-testid="item-remove" {...removeProps} />
            </FileUpload.Item>
          )}
        </FileUpload.List>
      ) : null}
      {rejected ? (
        <FileUpload.List rejected data-testid="rejected">
          {(file: File) => (
            <FileUpload.Item file={file} data-testid="rejected-item">
              <FileUpload.ItemName data-testid="rejected-name" />
              <FileUpload.ItemError data-testid="rejected-error">
                {errorChildren}
              </FileUpload.ItemError>
              <FileUpload.ItemRemove data-testid="rejected-remove" />
            </FileUpload.Item>
          )}
        </FileUpload.List>
      ) : null}
      {clear ? <FileUpload.Clear data-testid="clear" {...clearProps} /> : null}
    </FileUpload.Root>
  )
}

const TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  heic: 'image/heic',
  txt: 'text/plain',
  ts: 'text/plain',
}

const ALLOCATED_SIZE_LIMIT = 10_000_000

/**
 * A file of `size` zero bytes; the type follows the extension unless given, `lastModified` is
 * fixed. A size past 10 MB is reported by `size` without being allocated.
 */
function makeFile(
  name: string,
  {
    type,
    size = 10,
    lastModified = 1,
  }: { type?: string; size?: number; lastModified?: number } = {},
) {
  const extension = name.split('.').pop()!.toLowerCase()
  const file = new File([new Uint8Array(Math.min(size, ALLOCATED_SIZE_LIMIT))], name, {
    type: type ?? TYPES[extension] ?? '',
    lastModified,
  })
  if (size > ALLOCATED_SIZE_LIMIT) {
    Object.defineProperty(file, 'size', { value: size })
  }
  return file
}

// A 1x1 transparent PNG, so a browser can decode the preview.
const PNG_BYTES = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  ),
  (character) => character.charCodeAt(0),
)

const root = () => screen.getByTestId('root')
const dropzone = () => screen.getByTestId('dropzone')
const input = () => document.querySelector<HTMLInputElement>('input[type="file"]')!
const status = () => root().querySelector<HTMLElement>('[role="status"]')!
const announced = () => (status().textContent ?? '').replace(/⁠/g, '')
const texts = (testId: string) =>
  Array.from(document.querySelectorAll(`[data-testid="${testId}"]`)).map(
    (element) => element.textContent,
  )
const names = () => texts('item-name')
const rejectedNames = () => texts('rejected-name')
const rejectedErrors = () => texts('rejected-error')
const removes = () => screen.queryAllByTestId('item-remove')
const inputFiles = () => Array.from(input().files ?? []).map((file) => file.name)
const submitted = (name: string) =>
  new FormData(screen.getByTestId('form') as HTMLFormElement)
    .getAll(name)
    .map((entry) => (entry as File).name)

function fileList(files: File[]) {
  return Object.assign([...files], { item: (index: number) => files[index] ?? null })
}

/** Lets the add path, the folder walk and the status region finish. */
async function settle() {
  await act(async () => {
    for (let index = 0; index < 5; index += 1) {
      await new Promise((resolve) => {
        setTimeout(resolve, 0)
      })
    }
  })
}

/** The picker's result: the input holds `files`, then `change` fires, as a browser does. */
async function pick(files: File[]) {
  const element = input()
  if (isJSDOM) {
    let current: unknown = fileList(files)
    Object.defineProperty(element, 'files', {
      configurable: true,
      get: () => current,
      set: (next) => {
        current = next
      },
    })
  } else {
    const transfer = new DataTransfer()
    files.forEach((file) => transfer.items.add(file))
    element.files = transfer.files
  }
  await fireEvent.change(element)
  await settle()
}

/**
 * Counts the times the picker opens: calls of the input's `click()` or `showPicker()` (stubbed, so
 * no dialog opens), and click events on the input that nothing prevented (a label's activation).
 */
function watchPicker() {
  const element = input()
  const click = vi.spyOn(element, 'click').mockImplementation(() => {})
  const showPicker =
    typeof (element as any).showPicker === 'function'
      ? vi.spyOn(element as any, 'showPicker').mockImplementation(() => {})
      : undefined
  let activations = 0
  const onClick = (event: Event) => {
    if (event.target === element) {
      if (!event.defaultPrevented) {
        activations += 1
      }
      event.preventDefault()
    }
  }
  document.addEventListener('click', onClick)
  onTestFinished(() => document.removeEventListener('click', onClick))
  return () => click.mock.calls.length + (showPicker?.mock.calls.length ?? 0) + activations
}

interface Entry {
  isFile: boolean
  isDirectory: boolean
  name: string
  fullPath: string
  fileObject?: File
  file?: (success: (file: File) => void, failure?: (error: unknown) => void) => void
  createReader?: () => {
    readEntries: (success: (entries: Entry[]) => void, failure?: (error: unknown) => void) => void
  }
}

type Tree = File | { folder: string; children: Tree[]; gate?: Promise<void> }

const READ_BATCH = 100

/** File and Directory Entries API stand-ins; a folder's reader returns at most 100 entries a call. */
function entryOf(node: Tree, parent = ''): Entry {
  if (node instanceof File) {
    return {
      isFile: true,
      isDirectory: false,
      name: node.name,
      fullPath: `${parent}/${node.name}`,
      fileObject: node,
      file: (success) => {
        setTimeout(() => success(node), 0)
      },
    }
  }
  const fullPath = `${parent}/${node.folder}`
  const children = node.children.map((child) => entryOf(child, fullPath))
  return {
    isFile: false,
    isDirectory: true,
    name: node.folder,
    fullPath,
    createReader: () => {
      let offset = 0
      return {
        readEntries: (success) => {
          const batch = children.slice(offset, offset + READ_BATCH)
          offset += batch.length
          const deliver = () => success(batch)
          if (node.gate) {
            node.gate.then(deliver)
          } else {
            setTimeout(deliver, 0)
          }
        },
      }
    },
  }
}

interface Payload {
  entries?: Entry[]
  text?: string
  /** `Files` in `types` but no items, as Safari reports a drag. */
  noItems?: boolean
}

const filesPayload = (...files: File[]): Payload => ({
  entries: files.map((file) => entryOf(file)),
})

/**
 * A `DataTransfer` stand-in. During `dragenter` and `dragover` the data is protected: items show
 * their kind and type only, `files` is empty, no entry or file can be read.
 */
function dataTransfer(payload: Payload, mode: 'drag' | 'drop') {
  const entries = payload.entries ?? []
  const readable = mode === 'drop'
  const items = payload.noItems
    ? []
    : [
        ...entries.map((entry) => ({
          kind: 'file',
          type: entry.isFile ? entry.fileObject!.type : '',
          getAsFile: () => (readable && entry.isFile ? entry.fileObject! : null),
          getAsString: () => {},
          webkitGetAsEntry: () => (readable ? entry : null),
        })),
        ...(payload.text == null
          ? []
          : [
              {
                kind: 'string',
                type: 'text/plain',
                getAsFile: () => null,
                getAsString: (callback: (text: string) => void) => {
                  if (readable) {
                    callback(payload.text!)
                  }
                },
                webkitGetAsEntry: () => null,
              },
            ]),
      ]
  return {
    dropEffect: 'copy',
    effectAllowed: 'all',
    types: [
      ...(entries.length > 0 || payload.noItems ? ['Files'] : []),
      ...(payload.text == null ? [] : ['text/plain']),
    ],
    items,
    files: fileList(
      readable ? entries.filter((entry) => entry.isFile).map((e) => e.fileObject!) : [],
    ),
    getData: (type: string) => (readable && type === 'text/plain' ? (payload.text ?? '') : ''),
    setData: () => {},
    clearData: () => {},
  }
}

function dragEvent(type: string, payload: Payload) {
  const init = { bubbles: true, cancelable: true }
  const event = typeof DragEvent === 'function' ? new DragEvent(type, init) : new Event(type, init)
  Object.defineProperty(event, 'dataTransfer', {
    value: dataTransfer(payload, type === 'drop' ? 'drop' : 'drag'),
  })
  return event as DragEvent & { dataTransfer: ReturnType<typeof dataTransfer> }
}

async function drag(target: Element | Document, type: string, payload: Payload) {
  const event = dragEvent(type, payload)
  await fireEvent(target as Element, event)
  return event
}

/** `dragenter`, `dragover` and `drop` on `target`, then the add path settles. */
async function dropOn(target: Element, payload: Payload) {
  await drag(target, 'dragenter', payload)
  await drag(target, 'dragover', payload)
  const event = await drag(target, 'drop', payload)
  await settle()
  return event
}

async function paste(target: Element, payload: Payload) {
  const event = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', { value: dataTransfer(payload, 'drop') })
  await fireEvent(target, event)
  await settle()
  return event
}

function deferred() {
  let resolve!: () => void
  const promise = new Promise<void>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

/** Gives jsdom (which has none) object URL functions, and spies on them. */
function spyObjectUrls() {
  const native = typeof URL.createObjectURL === 'function'
  if (!native) {
    let count = 0
    ;(URL as any).createObjectURL = () => {
      count += 1
      return `blob:preview-${count}`
    }
    ;(URL as any).revokeObjectURL = () => {}
    onTestFinished(() => {
      delete (URL as any).createObjectURL
      delete (URL as any).revokeObjectURL
    })
  }
  return {
    create: vi.spyOn(URL, 'createObjectURL'),
    revoke: vi.spyOn(URL, 'revokeObjectURL'),
  }
}

const SIZE_FORMAT = { style: 'unit', unitDisplay: 'short', maximumSignificantDigits: 3 } as const

function formatSize(amount: number, unit: string, locale?: string) {
  return new Intl.NumberFormat(locale, { ...SIZE_FORMAT, unit }).format(amount)
}

describe('<FileUpload />', () => {
  const { render } = createRenderer()

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('Dropzone', () => {
    it('is a button with tabindex="0" named by its content, with no aria-label', async () => {
      await render(<Upload />)
      expect(screen.getByRole('button', { name: 'Drag files here' })).toBe(dropzone())
      expect(dropzone()).toHaveAttribute('tabindex', '0')
      expect(dropzone()).not.toHaveAttribute('aria-label')
      expect(dropzone()).not.toHaveAttribute('aria-disabled')
    })

    it('is one Tab stop: the hidden input is skipped', async () => {
      const { user } = await render(
        <div>
          <button type="button">before</button>
          <Upload />
          <button type="button">after</button>
        </div>,
      )
      await user.click(screen.getByText('before'))
      await user.keyboard('{Tab}')
      expect(dropzone()).toHaveFocus()
      await user.keyboard('{Tab}')
      expect(screen.getByText('after')).toHaveFocus()
    })

    it('opens the picker once on a click and keeps focus on itself', async () => {
      const { user } = await render(<Upload />)
      const opened = watchPicker()
      expect(opened()).toBe(0)
      await user.click(dropzone())
      expect(opened()).toBe(1)
      expect(dropzone()).toHaveFocus()
    })

    it('opens the picker within the press event, not in a later frame', async () => {
      const { user } = await render(<Upload />)
      const opened = watchPicker()
      let openedDuringClick = -1
      const record = (event: Event) => {
        if (event.target === dropzone()) {
          openedDuringClick = opened()
        }
      }
      document.addEventListener('click', record)
      onTestFinished(() => document.removeEventListener('click', record))
      await user.click(dropzone())
      expect(openedDuringClick).toBe(1)
    })

    it('opens the picker once on Enter (keydown) and once on Space (keyup)', async () => {
      const { user } = await render(<Upload />)
      const opened = watchPicker()
      await user.keyboard('{Tab}')
      expect(dropzone()).toHaveFocus()

      await fireEvent.keyDown(dropzone(), { key: 'Enter' })
      expect(opened()).toBe(1)
      await fireEvent.keyUp(dropzone(), { key: 'Enter' })
      expect(opened()).toBe(1)

      await fireEvent.keyDown(dropzone(), { key: ' ' })
      expect(opened()).toBe(1)
      await fireEvent.keyUp(dropzone(), { key: ' ' })
      expect(opened()).toBe(2)
      expect(dropzone()).toHaveFocus()
    })

    it('opens the picker once when a Field.Label inside it is clicked', async () => {
      const { user } = await render(
        <Field.Root>
          <Upload
            dropzoneContent={
              <Field.Label data-testid="label">Drop files or choose them</Field.Label>
            }
          />
        </Field.Root>,
      )
      const opened = watchPicker()
      await user.click(screen.getByTestId('label'))
      expect(opened()).toBe(1)
    })

    describe('prop: openOnPress', () => {
      it('has no role, no tab stop and no name with openOnPress={false}', async () => {
        await render(<Upload dropzoneProps={{ openOnPress: false }} />)
        expect(dropzone()).not.toHaveAttribute('role')
        expect(dropzone()).not.toHaveAttribute('tabindex')
        expect(dropzone()).not.toHaveAttribute('aria-labelledby')
        expect(screen.queryByRole('button', { name: 'Drag files here' })).toBe(null)
      })

      it('does not open the picker on a press with openOnPress={false}, and still takes drops', async () => {
        const onValueChange = vi.fn()
        const { user } = await render(
          <Upload dropzoneProps={{ openOnPress: false }} rootProps={{ onValueChange }} />,
        )
        const opened = watchPicker()
        await user.click(dropzone())
        expect(opened()).toBe(0)

        const report = makeFile('report.pdf')
        await dropOn(dropzone(), filesPayload(report))
        expect(onValueChange).toHaveBeenCalledTimes(1)
        expect(onValueChange.mock.calls[0][0]).toEqual([report])
      })
    })

    describe('with a Trigger inside', () => {
      it('has no role and no tab stop, and the Trigger is the one Tab stop', async () => {
        const { user } = await render(
          <div>
            <button type="button">before</button>
            <Upload trigger="inside" />
            <button type="button">after</button>
          </div>,
        )
        expect(dropzone()).not.toHaveAttribute('role')
        expect(dropzone()).not.toHaveAttribute('tabindex')
        expect(screen.getAllByRole('button', { name: /Browse|Drag files/ })).toEqual([
          screen.getByTestId('trigger'),
        ])
        await user.click(screen.getByText('before'))
        await user.keyboard('{Tab}')
        expect(screen.getByTestId('trigger')).toHaveFocus()
        await user.keyboard('{Tab}')
        expect(screen.getByText('after')).toHaveFocus()
      })

      it('opens the picker once from the Trigger and not from the rest of the Dropzone', async () => {
        const { user } = await render(<Upload trigger="inside" />)
        const opened = watchPicker()
        await user.click(screen.getByTestId('trigger'))
        expect(opened()).toBe(1)
        await user.click(dropzone())
        expect(opened()).toBe(1)
      })

      it('warns in development when openOnPress is set on it', async () => {
        await expect(async () => {
          await render(<Upload trigger="inside" dropzoneProps={{ openOnPress: true }} />)
          await settle()
        }).toWarnDev('FileUpload')
        expect(dropzone()).not.toHaveAttribute('role')
      })

      it('does not warn when openOnPress is not set', async () => {
        await expect(async () => {
          await render(<Upload trigger="inside" />)
          await settle()
        }).not.toWarnDev()
      })

      it('still takes drops', async () => {
        const onValueChange = vi.fn()
        await render(<Upload trigger="inside" rootProps={{ onValueChange }} />)
        const report = makeFile('report.pdf')
        await dropOn(dropzone(), filesPayload(report))
        expect(onValueChange.mock.calls[0][0]).toEqual([report])
        expect(onValueChange.mock.calls[0][1].reason).toBe('drop')
      })
    })
  })

  describe('Trigger', () => {
    it('is a type="button" button named by its content that opens the picker on click and Enter', async () => {
      const { user } = await render(<Upload dropzone={false} trigger="outside" />)
      const trigger = screen.getByRole('button', { name: 'Browse' })
      expect(trigger).toBe(screen.getByTestId('trigger'))
      expect(trigger.tagName).toBe('BUTTON')
      expect(trigger).toHaveAttribute('type', 'button')
      const opened = watchPicker()
      await user.click(trigger)
      expect(opened()).toBe(1)
      expect(trigger).toHaveFocus()
      await user.keyboard('{Enter}')
      expect(opened()).toBe(2)
    })
  })

  describe('the input', () => {
    it('renders one type="file" input, aria-hidden and tabindex="-1"', async () => {
      await render(<Upload trigger="outside" />)
      expect(document.querySelectorAll('input[type="file"]')).toHaveLength(1)
      expect(input()).toHaveAttribute('aria-hidden', 'true')
      expect(input()).toHaveAttribute('tabindex', '-1')
      expect(input()).not.toBeDisabled()
    })

    it('passes accept as given, multiple, capture and webkitdirectory to the input', async () => {
      const { setProps } = await render(<Upload />)
      expect(input()).not.toHaveAttribute('accept')
      expect(input()).not.toHaveAttribute('multiple')
      expect(input()).not.toHaveAttribute('capture')
      expect(input()).not.toHaveAttribute('webkitdirectory')
      expect(input()).not.toHaveAttribute('required')

      await setProps({
        rootProps: {
          accept: 'image/*, .PDF',
          multiple: true,
          capture: 'environment',
          directory: true,
          required: true,
        },
      })
      expect(input()).toHaveAttribute('accept', 'image/*, .PDF')
      expect(input()).toHaveAttribute('multiple')
      expect(input()).toHaveAttribute('capture', 'environment')
      expect(input()).toHaveAttribute('webkitdirectory')
      expect(input()).toHaveAttribute('required')
    })

    it('sets name and form on the input, and no name without one', async () => {
      const { setProps } = await render(<Upload />)
      expect(input()).not.toHaveAttribute('name')
      await setProps({ rootProps: { name: 'attachments', form: 'upload-form' } })
      expect(input()).toHaveAttribute('name', 'attachments')
      expect(input()).toHaveAttribute('form', 'upload-form')
    })

    it('moves focus from the input to the Dropzone', async () => {
      await render(<Upload />)
      expect(dropzone()).not.toHaveFocus()
      input().focus()
      await fireEvent.focus(input())
      expect(dropzone()).toHaveFocus()
    })

    it('moves focus from the input to the Trigger when there is no Dropzone', async () => {
      await render(<Upload dropzone={false} trigger="outside" />)
      const trigger = screen.getByTestId('trigger')
      expect(trigger).not.toHaveFocus()
      input().focus()
      await fireEvent.focus(input())
      expect(trigger).toHaveFocus()
    })

    it('hands the input to inputRef', async () => {
      const inputRef = React.createRef<HTMLInputElement>()
      await render(<Upload rootProps={{ inputRef }} />)
      expect(inputRef.current).toBe(input())
    })

    it.skipIf(isJSDOM)('holds the files of defaultValue after mount', async () => {
      await render(
        <Upload
          rootProps={{ multiple: true, defaultValue: [makeFile('a.pdf'), makeFile('b.pdf')] }}
        />,
      )
      expect(inputFiles()).toEqual(['a.pdf', 'b.pdf'])
    })

    it.skipIf(isJSDOM)(
      'is rewritten from the value after a pick, so it holds every file of the list',
      async () => {
        await render(<Upload rootProps={{ multiple: true }} />)
        await pick([makeFile('a.pdf')])
        await pick([makeFile('b.pdf')])
        expect(names()).toEqual(['a.pdf', 'b.pdf'])
        expect(inputFiles()).toEqual(['a.pdf', 'b.pdf'])
      },
    )

    it.skipIf(isJSDOM)('is rewritten from the value after a drop and a paste', async () => {
      await render(<Upload rootProps={{ multiple: true }} />)
      await dropOn(dropzone(), filesPayload(makeFile('a.pdf')))
      expect(inputFiles()).toEqual(['a.pdf'])
      dropzone().focus()
      await paste(dropzone(), filesPayload(makeFile('b.png')))
      expect(inputFiles()).toEqual(['a.pdf', 'b.png'])
    })
  })

  describe('the value', () => {
    it('is an empty list by default', async () => {
      await render(<Upload />)
      expect(names()).toEqual([])
      expect(screen.getByTestId('list')).toHaveAttribute('data-empty')
    })

    it('appends picked files with multiple, with reason input-change and eventDetails.added', async () => {
      const onValueChange = vi.fn()
      const a = makeFile('a.pdf')
      const b = makeFile('b.pdf')
      const c = makeFile('c.pdf')
      await render(<Upload rootProps={{ multiple: true, defaultValue: [a], onValueChange }} />)
      await pick([b, c])
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toEqual([a, b, c])
      expect(onValueChange.mock.calls[0][1].reason).toBe('input-change')
      expect(onValueChange.mock.calls[0][1].added).toEqual([b, c])
      expect(onValueChange.mock.calls[0][1].removed).toEqual([])
      expect(names()).toEqual(['a.pdf', 'b.pdf', 'c.pdf'])
      expect(screen.getByTestId('list')).not.toHaveAttribute('data-empty')
    })

    it('replaces the file without multiple, with eventDetails.added and removed', async () => {
      const onValueChange = vi.fn()
      const a = makeFile('a.pdf')
      const b = makeFile('b.pdf')
      await render(<Upload rootProps={{ defaultValue: [a], onValueChange }} />)
      await pick([b])
      expect(onValueChange.mock.calls[0][0]).toEqual([b])
      expect(onValueChange.mock.calls[0][1].reason).toBe('input-change')
      expect(onValueChange.mock.calls[0][1].added).toEqual([b])
      expect(onValueChange.mock.calls[0][1].removed).toEqual([a])
      expect(names()).toEqual(['b.pdf'])
    })

    it('keeps the value when the picker returns no files', async () => {
      const onValueChange = vi.fn()
      await render(<Upload rootProps={{ multiple: true, onValueChange }} />)
      await pick([makeFile('a.pdf')])
      expect(onValueChange).toHaveBeenCalledTimes(1)
      await pick([])
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(names()).toEqual(['a.pdf'])
    })

    it.skipIf(isJSDOM)('keeps the input files when the picker returns no files', async () => {
      await render(<Upload rootProps={{ multiple: true }} />)
      await pick([makeFile('a.pdf')])
      await pick([])
      expect(inputFiles()).toEqual(['a.pdf'])
    })

    it('does nothing when the same file is picked again without multiple', async () => {
      const onValueChange = vi.fn()
      const onFileReject = vi.fn()
      const a = makeFile('a.pdf')
      await render(<Upload rootProps={{ onValueChange, onFileReject }} />)
      await pick([a])
      expect(onValueChange).toHaveBeenCalledTimes(1)
      await pick([a])
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onFileReject).not.toHaveBeenCalled()
      expect(rejectedNames()).toEqual([])
      expect(names()).toEqual(['a.pdf'])
    })

    it('keeps a controlled value until the prop changes', async () => {
      const onValueChange = vi.fn()
      const a = makeFile('a.pdf')
      const b = makeFile('b.pdf')
      const { setProps } = await render(
        <Upload rootProps={{ multiple: true, value: [a], onValueChange }} />,
      )
      await pick([b])
      expect(onValueChange.mock.calls[0][0]).toEqual([a, b])
      expect(names()).toEqual(['a.pdf'])

      await setProps({ rootProps: { multiple: true, value: [a, b], onValueChange } })
      expect(names()).toEqual(['a.pdf', 'b.pdf'])
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('adds to the given files after a controlled value was emptied with the same array', async () => {
      const onValueChange = vi.fn()
      const none: File[] = []
      const a = makeFile('a.pdf')
      const b = makeFile('b.pdf')
      const { setProps } = await render(
        <Upload rootProps={{ multiple: true, value: none, onValueChange }} />,
      )
      await pick([a])
      await setProps({ rootProps: { multiple: true, value: [a], onValueChange } })
      await setProps({ rootProps: { multiple: true, value: none, onValueChange } })

      await pick([b])
      expect(onValueChange.mock.calls.map((call) => call[0])).toEqual([[a], [b]])
    })

    it('leaves out a file the controlled value did not take from the next change', async () => {
      const onValueChange = vi.fn()
      const a = makeFile('a.pdf')
      const b = makeFile('b.pdf')
      await render(<Upload rootProps={{ multiple: true, value: [], onValueChange }} />)
      await pick([a])
      expect(names()).toEqual([])

      await pick([b])
      expect(onValueChange.mock.calls.map((call) => call[0])).toEqual([[a], [b]])
    })

    it('adds files to those added just before in the same task', async () => {
      const actionsRef = { current: null as { add(files: File[]): void } | null }
      const onValueChange = vi.fn()
      const a = makeFile('a.pdf')
      const b = makeFile('b.pdf')
      await render(<Upload rootProps={{ actionsRef, multiple: true, value: [], onValueChange }} />)
      await act(async () => {
        actionsRef.current!.add([a])
        actionsRef.current!.add([b])
      })
      expect(onValueChange.mock.calls.map((call) => call[0])).toEqual([[a], [a, b]])
    })

    it.skipIf(isJSDOM)(
      'keeps the input files at a controlled value that did not change',
      async () => {
        const a = makeFile('a.pdf')
        await render(<Upload rootProps={{ multiple: true, value: [a], onValueChange: () => {} }} />)
        await pick([makeFile('b.pdf')])
        expect(inputFiles()).toEqual(['a.pdf'])
      },
    )

    it('keeps the value when the change is canceled', async () => {
      const onValueChange = vi.fn((_value: File[], details: { cancel: () => void }) => {
        details.cancel()
      })
      await render(<Upload rootProps={{ multiple: true, onValueChange }} />)
      await pick([makeFile('a.pdf')])
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(names()).toEqual([])
    })

    it('shows a controlled value over maxFiles as given, and warns in development', async () => {
      const files = [makeFile('a.pdf'), makeFile('b.pdf'), makeFile('c.pdf')]
      await expect(async () => {
        await render(<Upload rootProps={{ value: files, multiple: true, maxFiles: 2 }} />)
        await settle()
      }).toWarnDev('FileUpload')
      expect(names()).toEqual(['a.pdf', 'b.pdf', 'c.pdf'])
    })

    it('shows a controlled value of two files without multiple as given, and warns in development', async () => {
      const files = [makeFile('a.pdf'), makeFile('b.pdf')]
      await expect(async () => {
        await render(<Upload rootProps={{ value: files }} />)
        await settle()
      }).toWarnDev('FileUpload')
      expect(names()).toEqual(['a.pdf', 'b.pdf'])
    })
  })

  describe('prop: accept', () => {
    it.each([
      { name: 'a MIME type', accept: 'image/png', file: makeFile('photo.png') },
      { name: 'an upper-case MIME type', accept: 'IMAGE/PNG', file: makeFile('photo.png') },
      {
        name: 'a MIME type with parameters',
        accept: 'text/plain',
        file: makeFile('notes.txt', { type: 'text/plain;charset=utf-8' }),
      },
      { name: 'an image/* wildcard', accept: 'image/*', file: makeFile('photo.heic') },
      {
        name: 'a wildcard of any type',
        accept: 'font/*',
        file: makeFile('inter.woff2', { type: 'font/woff2' }),
      },
      { name: 'an extension, case-insensitive', accept: '.pdf', file: makeFile('REPORT.PDF') },
      {
        name: 'an extension for an empty type',
        accept: '.md',
        file: makeFile('notes.md', { type: '' }),
      },
      { name: 'any token of the list', accept: 'image/png, .pdf', file: makeFile('report.pdf') },
    ])('accepts a file that matches $name', async ({ accept, file }) => {
      const onValueChange = vi.fn()
      const onFileReject = vi.fn()
      await render(<Upload rootProps={{ accept, onValueChange, onFileReject }} />)
      await pick([file])
      expect(onFileReject).not.toHaveBeenCalled()
      expect(onValueChange.mock.calls[0][0]).toEqual([file])
    })

    it.each([
      { name: 'another MIME type', accept: 'image/png', file: makeFile('photo.jpg') },
      { name: 'another wildcard', accept: 'image/*', file: makeFile('report.pdf') },
      { name: 'another extension', accept: '.png', file: makeFile('notes.txt') },
      {
        name: 'a MIME token, for an empty type',
        accept: 'image/png',
        file: makeFile('photo.png', { type: '' }),
      },
    ])(
      'rejects a file that matches $name only, with file-invalid-type',
      async ({ accept, file }) => {
        const onValueChange = vi.fn()
        const onFileReject = vi.fn()
        await render(<Upload rootProps={{ accept, onValueChange, onFileReject }} />)
        await pick([file])
        expect(onValueChange).not.toHaveBeenCalled()
        expect(onFileReject.mock.calls[0][0]).toEqual([
          { file, errors: [{ code: 'file-invalid-type', message: 'File type not accepted' }] },
        ])
        expect(onFileReject.mock.calls[0][1].reason).toBe('input-change')
        expect(rejectedNames()).toEqual([file.name])
        expect(rejectedErrors()).toEqual(['File type not accepted'])
      },
    )

    it('accepts every file without accept', async () => {
      const onValueChange = vi.fn()
      const file = makeFile('anything.bin', { type: '' })
      await render(<Upload rootProps={{ onValueChange }} />)
      await pick([file])
      expect(onValueChange.mock.calls[0][0]).toEqual([file])
    })
  })

  describe('prop: maxFiles', () => {
    it('fills the remaining room in order and rejects the rest with too-many-files', async () => {
      const onValueChange = vi.fn()
      const onFileReject = vi.fn()
      const a = makeFile('a.pdf')
      const files = [makeFile('b.pdf'), makeFile('c.pdf'), makeFile('d.pdf')]
      await render(
        <Upload
          rootProps={{
            multiple: true,
            maxFiles: 3,
            defaultValue: [a],
            onValueChange,
            onFileReject,
          }}
        />,
      )
      await dropOn(dropzone(), filesPayload(...files))
      expect(onValueChange.mock.calls[0][0]).toEqual([a, files[0], files[1]])
      expect(onValueChange.mock.calls[0][1].added).toEqual([files[0], files[1]])
      expect(onValueChange.mock.calls[0][1].reason).toBe('drop')
      expect(onFileReject.mock.calls[0][0]).toEqual([
        {
          file: files[2],
          errors: [{ code: 'too-many-files', message: 'You can add up to 3 files' }],
        },
      ])
      expect(onFileReject.mock.calls[0][1].reason).toBe('drop')
      expect(rejectedNames()).toEqual(['d.pdf'])
    })

    it('counts only the files that pass the other checks against the room', async () => {
      const onValueChange = vi.fn()
      const onFileReject = vi.fn()
      const wrong = makeFile('notes.txt')
      const b = makeFile('b.pdf')
      const c = makeFile('c.pdf')
      const d = makeFile('d.pdf')
      await render(
        <Upload
          rootProps={{ multiple: true, maxFiles: 2, accept: '.pdf', onValueChange, onFileReject }}
        />,
      )
      await dropOn(dropzone(), filesPayload(wrong, b, c, d))
      expect(onValueChange.mock.calls[0][0]).toEqual([b, c])
      expect(
        onFileReject.mock.calls[0][0].map(
          (rejection: { file: File; errors: { code: string }[] }) => [
            rejection.file.name,
            rejection.errors.map((error) => error.code),
          ],
        ),
      ).toEqual([
        ['notes.txt', ['file-invalid-type']],
        ['d.pdf', ['too-many-files']],
      ])
    })

    it('rejects two or more incoming files without multiple, and keeps the value', async () => {
      const onValueChange = vi.fn()
      const onFileReject = vi.fn()
      const a = makeFile('a.pdf')
      await render(
        <Upload rootProps={{ maxFiles: 5, defaultValue: [a], onValueChange, onFileReject }} />,
      )
      await dropOn(dropzone(), filesPayload(makeFile('b.pdf'), makeFile('c.pdf')))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(names()).toEqual(['a.pdf'])
      expect(rejectedNames()).toEqual(['b.pdf', 'c.pdf'])
      expect(rejectedErrors()).toEqual(['You can add only one file', 'You can add only one file'])
      expect(onFileReject.mock.calls[0][0].map((r: any) => r.errors[0].code)).toEqual([
        'too-many-files',
        'too-many-files',
      ])
    })

    it('replaces the value with the one passing file of a batch without multiple', async () => {
      const onValueChange = vi.fn()
      const good = makeFile('photo.png')
      await render(
        <Upload
          rootProps={{ accept: 'image/*', defaultValue: [makeFile('a.png')], onValueChange }}
        />,
      )
      await dropOn(dropzone(), filesPayload(makeFile('notes.txt'), good))
      expect(onValueChange.mock.calls[0][0]).toEqual([good])
      expect(rejectedNames()).toEqual(['notes.txt'])
    })

    it('sets data-max-reached with multiple once the value holds maxFiles', async () => {
      const { user } = await render(
        <Upload
          rootProps={{
            multiple: true,
            maxFiles: 2,
            defaultValue: [makeFile('a.pdf'), makeFile('b.pdf')],
          }}
        />,
      )
      expect(root()).toHaveAttribute('data-max-reached')
      await user.click(removes()[0])
      expect(root()).not.toHaveAttribute('data-max-reached')
    })

    it('does not set data-max-reached without multiple', async () => {
      await render(<Upload rootProps={{ maxFiles: 1, defaultValue: [makeFile('a.pdf')] }} />)
      expect(root()).not.toHaveAttribute('data-max-reached')
    })

    it('keeps the controls usable at maxFiles and rejects a further file with the reason announced', async () => {
      const { user } = await render(
        <Upload rootProps={{ multiple: true, maxFiles: 1, defaultValue: [makeFile('a.pdf')] }} />,
      )
      expect(dropzone()).not.toHaveAttribute('aria-disabled')
      const opened = watchPicker()
      await user.click(dropzone())
      expect(opened()).toBe(1)

      await pick([makeFile('b.pdf')])
      expect(names()).toEqual(['a.pdf'])
      expect(rejectedErrors()).toEqual(['You can add only one file'])
      await waitFor(() => {
        expect(announced()).toBe('b.pdf was not added: You can add only one file')
      })
    })
  })

  describe('prop: maxSize and minSize', () => {
    it.each([
      { name: 'at maxSize', size: 100, code: null },
      { name: 'over maxSize', size: 101, code: 'file-too-large' },
      { name: 'at minSize', size: 10, code: null },
      { name: 'under minSize', size: 9, code: 'file-too-small' },
    ])('checks a file $name with inclusive bounds', async ({ size, code }) => {
      const onFileReject = vi.fn()
      const onValueChange = vi.fn()
      const file = makeFile('a.pdf', { size })
      await render(
        <Upload rootProps={{ maxSize: 100, minSize: 10, onValueChange, onFileReject }} />,
      )
      await pick([file])
      expect(onValueChange.mock.calls.map((call) => call[0])).toEqual(code ? [] : [[file]])
      expect(
        onFileReject.mock.calls.map((call) => call[0][0].errors.map((error: any) => error.code)),
      ).toEqual(code ? [[code]] : [])
    })

    it('says the limit formatted as a size in the messages', async () => {
      await render(<Upload rootProps={{ multiple: true, maxSize: 5_000_000, minSize: 1000 }} />)
      await pick([makeFile('big.pdf', { size: 5_000_001 }), makeFile('tiny.pdf', { size: 999 })])
      expect(rejectedErrors()).toEqual([
        `File must be smaller than ${formatSize(5, 'megabyte')}`,
        `File must be at least ${formatSize(1, 'kilobyte')}`,
      ])
    })

    it('formats the limit in the messages with locale', async () => {
      await render(<Upload rootProps={{ maxSize: 2_500_000, locale: 'de-DE' }} />)
      await pick([makeFile('big.pdf', { size: 3_000_000 })])
      expect(rejectedErrors()).toEqual([
        `File must be smaller than ${formatSize(2.5, 'megabyte', 'de-DE')}`,
      ])
    })
  })

  describe('duplicates', () => {
    it('rejects a file already in the value with duplicate', async () => {
      const onValueChange = vi.fn()
      const onFileReject = vi.fn()
      const a = makeFile('a.pdf')
      await render(
        <Upload rootProps={{ multiple: true, defaultValue: [a], onValueChange, onFileReject }} />,
      )
      await pick([makeFile('a.pdf')])
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onFileReject.mock.calls[0][0][0].errors).toEqual([
        { code: 'duplicate', message: 'File already added' },
      ])
      expect(names()).toEqual(['a.pdf'])
    })

    it('rejects the second copy of a file within one batch', async () => {
      const onValueChange = vi.fn()
      const a = makeFile('a.pdf')
      await render(<Upload rootProps={{ multiple: true, onValueChange }} />)
      await pick([a, makeFile('a.pdf')])
      expect(onValueChange.mock.calls[0][0]).toEqual([a])
      expect(rejectedNames()).toEqual(['a.pdf'])
      expect(rejectedErrors()).toEqual(['File already added'])
    })

    it.each([
      { name: 'size', other: makeFile('a.pdf', { size: 11 }) },
      { name: 'type', other: makeFile('a.pdf', { type: 'text/plain' }) },
      { name: 'lastModified', other: makeFile('a.pdf', { lastModified: 2 }) },
    ])('keeps two files with the same name and a different $name', async ({ other }) => {
      const onValueChange = vi.fn()
      const a = makeFile('a.pdf')
      await render(<Upload rootProps={{ multiple: true, defaultValue: [a], onValueChange }} />)
      await pick([other])
      expect(onValueChange.mock.calls[0][0]).toEqual([a, other])
    })
  })

  describe('prop: validate', () => {
    it('rejects a file for which validate returns a message, with code custom', async () => {
      const onValueChange = vi.fn()
      const onFileReject = vi.fn()
      const taken = makeFile('taken.pdf')
      const fresh = makeFile('fresh.pdf')
      await render(
        <Upload
          rootProps={{
            multiple: true,
            validate: (file: File) => (file.name === 'taken.pdf' ? 'Name taken' : null),
            onValueChange,
            onFileReject,
          }}
        />,
      )
      await pick([taken, fresh])
      expect(onValueChange.mock.calls[0][0]).toEqual([fresh])
      expect(onFileReject.mock.calls[0][0]).toEqual([
        { file: taken, errors: [{ code: 'custom', message: 'Name taken' }] },
      ])
      expect(rejectedErrors()).toEqual(['Name taken'])
    })

    it('rejects with every message of an array', async () => {
      const onFileReject = vi.fn()
      await render(
        <Upload rootProps={{ validate: () => ['Too wide', 'Too tall'], onFileReject }} />,
      )
      await pick([makeFile('a.png')])
      expect(onFileReject.mock.calls[0][0][0].errors).toEqual([
        { code: 'custom', message: 'Too wide' },
        { code: 'custom', message: 'Too tall' },
      ])
    })

    it('passes the file and the current value', async () => {
      const validate = vi.fn((_file: File, _options: { value: File[] }) => null)
      const a = makeFile('a.pdf')
      const b = makeFile('b.pdf')
      await render(<Upload rootProps={{ multiple: true, defaultValue: [a], validate }} />)
      await pick([b])
      expect(validate).toHaveBeenCalledTimes(1)
      expect(validate.mock.calls[0][0]).toBe(b)
      expect(validate.mock.calls[0][1].value).toEqual([a])
    })

    it('runs only after the built-in checks pass', async () => {
      const validate = vi.fn(() => null)
      await render(<Upload rootProps={{ accept: '.pdf', validate }} />)
      await pick([makeFile('photo.png')])
      expect(validate).not.toHaveBeenCalled()
    })

    it('waits for an asynchronous validate with data-processing, then adds the passing files in their order', async () => {
      const onValueChange = vi.fn()
      const checks = new Map<string, (result: string | null) => void>()
      const validate = (file: File) =>
        new Promise<string | null>((resolve) => {
          checks.set(file.name, resolve)
        })
      const a = makeFile('a.pdf')
      const b = makeFile('b.pdf')
      const c = makeFile('c.pdf')
      await render(<Upload rootProps={{ multiple: true, validate, onValueChange }} />)
      expect(root()).not.toHaveAttribute('data-processing')

      await pick([a, b, c])
      expect(root()).toHaveAttribute('data-processing')
      expect(checks.size).toBe(3)

      checks.get('c.pdf')!(null)
      checks.get('b.pdf')!('Not allowed')
      await settle()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(root()).toHaveAttribute('data-processing')

      checks.get('a.pdf')!(null)
      await settle()
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toEqual([a, c])
      expect(rejectedErrors()).toEqual(['Not allowed'])
      expect(root()).not.toHaveAttribute('data-processing')
    })

    it('discards pending and queued files on form reset', async () => {
      const pending = deferred()
      const validate = (file: File) =>
        file.name === 'a.pdf' ? pending.promise.then(() => null) : null
      const template = customElements.get('hamur-file-upload') ? (
        <FileUpload.List>
          <template
            dangerouslySetInnerHTML={{
              __html: `<hamur-file-upload-item>
                <hamur-file-upload-item-name data-testid="item-name"></hamur-file-upload-item-name>
              </hamur-file-upload-item>`,
            }}
          />
        </FileUpload.List>
      ) : null
      const { user } = await render(
        <form>
          <Upload
            rootProps={{ name: 'files', multiple: true, validate }}
            list={!template}
            extra={template}
          />
          <button type="reset">reset</button>
        </form>,
      )
      await pick([makeFile('a.pdf')])
      await dropOn(dropzone(), filesPayload(makeFile('b.pdf')))
      await user.click(screen.getByText('reset'))
      await settle()
      await pick([makeFile('c.pdf')])
      pending.resolve()
      await settle()
      expect(names()).toEqual(['c.pdf'])
      expect(root()).not.toHaveAttribute('data-processing')
    })

    it('queues attempts: a later attempt is added after an earlier one that is still pending', async () => {
      const onValueChange = vi.fn()
      const pending = deferred()
      const validate = (file: File) =>
        file.name === 'a.pdf' ? pending.promise.then(() => null) : null
      const a = makeFile('a.pdf')
      const b = makeFile('b.pdf')
      await render(<Upload rootProps={{ multiple: true, validate, onValueChange }} />)
      await pick([a])
      await dropOn(dropzone(), filesPayload(b))
      expect(onValueChange).not.toHaveBeenCalled()

      pending.resolve()
      await settle()
      expect(onValueChange.mock.calls.map((call) => call[0])).toEqual([[a], [a, b]])
      expect(onValueChange.mock.calls.map((call) => call[1].reason)).toEqual([
        'input-change',
        'drop',
      ])
    })
  })

  describe('rejections', () => {
    it('lists a rejection with its file and message, and leaves the value unchanged', async () => {
      const onValueChange = vi.fn()
      const a = makeFile('a.png')
      await render(
        <Upload
          rootProps={{ multiple: true, accept: 'image/*', defaultValue: [a], onValueChange }}
        />,
      )
      const rejectedList = screen.getByTestId('rejected')
      expect(rejectedList).toHaveAttribute('data-rejected')
      expect(rejectedList).toHaveAttribute('data-empty')

      await dropOn(dropzone(), filesPayload(makeFile('report.pdf')))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(names()).toEqual(['a.png'])
      expect(rejectedList).not.toHaveAttribute('data-empty')
      expect(screen.getByTestId('rejected-item')).toHaveAttribute('data-rejected')
      expect(screen.getByTestId('item')).not.toHaveAttribute('data-rejected')
      expect(rejectedNames()).toEqual(['report.pdf'])
      expect(rejectedErrors()).toEqual(['File type not accepted'])
    })

    it('collects every failed built-in check of a file in order', async () => {
      const onFileReject = vi.fn()
      await render(<Upload rootProps={{ accept: 'image/*', maxSize: 5, onFileReject }} />)
      await pick([makeFile('report.pdf', { size: 6 })])
      expect(onFileReject.mock.calls[0][0][0].errors.map((error: any) => error.code)).toEqual([
        'file-invalid-type',
        'file-too-large',
      ])
    })

    it('passes the errors to an ItemError children function', async () => {
      await render(
        <Upload
          rootProps={{ accept: 'image/*', maxSize: 5 }}
          errorChildren={(errors) => errors.map((error) => error.code).join('|')}
        />,
      )
      await pick([makeFile('report.pdf', { size: 6 })])
      expect(rejectedErrors()).toEqual(['file-invalid-type|file-too-large'])
    })

    it('does not make the Field invalid', async () => {
      await render(
        <Field.Root name="attachments" data-testid="field">
          <Upload rootProps={{ accept: 'image/*' }} />
        </Field.Root>,
      )
      await pick([makeFile('report.pdf')])
      expect(rejectedNames()).toEqual(['report.pdf'])
      expect(screen.getByTestId('field')).not.toHaveAttribute('data-invalid')
      expect(dropzone()).not.toHaveAttribute('aria-invalid')
    })

    it('replaces the rejections at the next attempt that adds', async () => {
      await render(<Upload rootProps={{ multiple: true, accept: 'image/*' }} />)
      await pick([makeFile('report.pdf')])
      expect(rejectedNames()).toEqual(['report.pdf'])
      await pick([makeFile('photo.png')])
      expect(rejectedNames()).toEqual([])
      expect(names()).toEqual(['photo.png'])
    })

    it('dismisses a rejection with its ItemRemove, named "Dismiss {name}", without a value change', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Upload rootProps={{ multiple: true, accept: 'image/*', onValueChange }} />,
      )
      await pick([makeFile('report.pdf'), makeFile('notes.txt')])
      expect(rejectedNames()).toEqual(['report.pdf', 'notes.txt'])
      const dismiss = screen.getByRole('button', { name: 'Dismiss report.pdf' })
      expect(dismiss).toBe(screen.getAllByTestId('rejected-remove')[0])
      await user.click(dismiss)
      expect(rejectedNames()).toEqual(['notes.txt'])
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('drop', () => {
    it('adds dropped files with reason drop and cancels the drop', async () => {
      const onValueChange = vi.fn()
      const a = makeFile('a.pdf')
      const b = makeFile('b.png')
      await render(<Upload rootProps={{ multiple: true, onValueChange }} />)
      const event = await dropOn(dropzone(), filesPayload(a, b))
      expect(event.defaultPrevented).toBe(true)
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toEqual([a, b])
      expect(onValueChange.mock.calls[0][1].reason).toBe('drop')
      expect(onValueChange.mock.calls[0][1].added).toEqual([a, b])
    })

    it('cancels dragover with files and sets dropEffect to copy', async () => {
      await render(<Upload />)
      const event = await drag(dropzone(), 'dragover', filesPayload(makeFile('a.pdf')))
      expect(event.defaultPrevented).toBe(true)
      expect(event.dataTransfer.dropEffect).toBe('copy')
    })

    it('leaves a text drop to the browser and adds nothing', async () => {
      const onValueChange = vi.fn()
      await render(<Upload rootProps={{ onValueChange }} />)
      await drag(dropzone(), 'dragenter', { text: 'hello' })
      expect(dropzone()).not.toHaveAttribute('data-dragging')
      const over = await drag(dropzone(), 'dragover', { text: 'hello' })
      expect(over.defaultPrevented).toBe(false)
      const event = await drag(dropzone(), 'drop', { text: 'hello' })
      await settle()
      expect(event.defaultPrevented).toBe(false)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('ignores drops with allowDrop={false}', async () => {
      const onValueChange = vi.fn()
      await render(<Upload rootProps={{ allowDrop: false, onValueChange }} />)
      const over = await drag(dropzone(), 'dragover', filesPayload(makeFile('a.pdf')))
      expect(over.dataTransfer.dropEffect).toBe('none')
      await dropOn(dropzone(), filesPayload(makeFile('a.pdf')))
      expect(onValueChange).not.toHaveBeenCalled()
    })

    describe('folders', () => {
      it('expands a dropped folder into its files, past 100 entries and into subfolders', async () => {
        const onValueChange = vi.fn()
        const photos = Array.from({ length: 120 }, (_, index) => makeFile(`photo-${index}.png`))
        const raw = Array.from({ length: 30 }, (_, index) => makeFile(`raw-${index}.png`))
        await render(<Upload list={false} rootProps={{ multiple: true, onValueChange }} />)
        await dropOn(dropzone(), {
          entries: [
            entryOf({ folder: 'photos', children: [...photos, { folder: 'raw', children: raw }] }),
          ],
        })
        await waitFor(() => {
          expect(onValueChange).toHaveBeenCalledTimes(1)
        })
        const added: File[] = onValueChange.mock.calls[0][0]
        expect(added).toHaveLength(150)
        expect(new Set(added)).toEqual(new Set([...photos, ...raw]))
        expect(onValueChange.mock.calls[0][1].reason).toBe('drop')
      })

      it('keeps two equal files from different folders: the relative path is in the key', async () => {
        const onValueChange = vi.fn()
        const first = makeFile('index.ts')
        const second = makeFile('index.ts')
        await render(<Upload rootProps={{ multiple: true, onValueChange }} />)
        await dropOn(dropzone(), {
          entries: [
            entryOf({
              folder: 'project',
              children: [
                { folder: 'src', children: [first] },
                { folder: 'lib', children: [second] },
              ],
            }),
          ],
        })
        await waitFor(() => {
          expect(onValueChange).toHaveBeenCalledTimes(1)
        })
        expect(onValueChange.mock.calls[0][0]).toHaveLength(2)
        expect(rejectedNames()).toEqual([])
      })

      it('sets data-processing while a folder is read', async () => {
        const onValueChange = vi.fn()
        const gate = deferred()
        await render(<Upload rootProps={{ multiple: true, onValueChange }} />)
        await dropOn(dropzone(), {
          entries: [entryOf({ folder: 'docs', children: [makeFile('a.pdf')], gate: gate.promise })],
        })
        expect(root()).toHaveAttribute('data-processing')
        expect(onValueChange).not.toHaveBeenCalled()

        gate.resolve()
        await waitFor(() => {
          expect(onValueChange).toHaveBeenCalledTimes(1)
        })
        expect(onValueChange.mock.calls[0][0].map((file: File) => file.name)).toEqual(['a.pdf'])
        expect(root()).not.toHaveAttribute('data-processing')
      })
    })
  })

  describe('drag state', () => {
    it('sets data-dragging on the Dropzone and the Root while files move between its children', async () => {
      await render(<Upload dropzoneContent={<span data-testid="child">Drag files here</span>} />)
      const payload = filesPayload(makeFile('a.pdf'))
      expect(dropzone()).not.toHaveAttribute('data-dragging')

      await drag(dropzone(), 'dragenter', payload)
      expect(dropzone()).toHaveAttribute('data-dragging')
      expect(root()).toHaveAttribute('data-dragging')

      await drag(screen.getByTestId('child'), 'dragenter', payload)
      await drag(dropzone(), 'dragleave', payload)
      expect(dropzone()).toHaveAttribute('data-dragging')

      await drag(screen.getByTestId('child'), 'dragleave', payload)
      expect(dropzone()).not.toHaveAttribute('data-dragging')
      expect(root()).not.toHaveAttribute('data-dragging')
    })

    it('clears data-dragging on drop', async () => {
      await render(<Upload />)
      const payload = filesPayload(makeFile('a.pdf'))
      await drag(dropzone(), 'dragenter', payload)
      expect(dropzone()).toHaveAttribute('data-dragging')
      await dropOn(dropzone(), payload)
      expect(dropzone()).not.toHaveAttribute('data-dragging')
      expect(root()).not.toHaveAttribute('data-dragging')
    })

    it('clears data-dragging on dragend', async () => {
      await render(<Upload />)
      const payload = filesPayload(makeFile('a.pdf'))
      await drag(dropzone(), 'dragenter', payload)
      expect(dropzone()).toHaveAttribute('data-dragging')
      await drag(document.body, 'dragend', payload)
      expect(dropzone()).not.toHaveAttribute('data-dragging')
    })

    it.each([
      {
        name: 'data-drag-accept for a matching MIME type',
        rootProps: { accept: 'image/*' },
        payload: () => filesPayload(makeFile('a.png')),
        dragAccept: true,
        dragReject: false,
        dropEffect: 'copy',
      },
      {
        name: 'data-drag-reject for a MIME type that does not match',
        rootProps: { accept: 'image/*' },
        payload: () => filesPayload(makeFile('a.pdf')),
        dragAccept: false,
        dragReject: true,
        dropEffect: 'none',
      },
      {
        name: 'data-drag-reject for two files without multiple',
        rootProps: {},
        payload: () => filesPayload(makeFile('a.pdf'), makeFile('b.pdf')),
        dragAccept: false,
        dragReject: true,
        dropEffect: 'none',
      },
      {
        name: 'data-drag-reject with no room left',
        rootProps: { multiple: true, maxFiles: 1, defaultValue: [makeFile('z.pdf')] },
        payload: () => filesPayload(makeFile('a.pdf')),
        dragAccept: false,
        dragReject: true,
        dropEffect: 'none',
      },
      {
        name: 'neither for an empty items list',
        rootProps: { accept: 'image/*' },
        payload: (): Payload => ({ noItems: true }),
        dragAccept: false,
        dragReject: false,
        dropEffect: 'copy',
      },
      {
        name: 'neither when accept has only extensions',
        rootProps: { accept: '.png' },
        payload: () => filesPayload(makeFile('a.png')),
        dragAccept: false,
        dragReject: false,
        dropEffect: 'copy',
      },
      {
        name: 'neither for a file with an empty type',
        rootProps: { accept: 'image/*' },
        payload: () => filesPayload(makeFile('a.heic', { type: '' })),
        dragAccept: false,
        dragReject: false,
        dropEffect: 'copy',
      },
    ])('sets $name', async ({ rootProps, payload, dragAccept, dragReject, dropEffect }) => {
      await render(<Upload rootProps={rootProps} />)
      await drag(dropzone(), 'dragenter', payload())
      const over = await drag(dropzone(), 'dragover', payload())
      expect(dropzone()).toHaveAttribute('data-dragging')
      expect(dropzone().hasAttribute('data-drag-accept')).toBe(dragAccept)
      expect(dropzone().hasAttribute('data-drag-reject')).toBe(dragReject)
      expect(over.dataTransfer.dropEffect).toBe(dropEffect)

      await drag(dropzone(), 'dragleave', payload())
      expect(dropzone()).not.toHaveAttribute('data-drag-accept')
      expect(dropzone()).not.toHaveAttribute('data-drag-reject')
    })

    it.each([
      { name: 'a drop', end: () => drag(document.body, 'drop', filesPayload(makeFile('a.pdf'))) },
      {
        name: 'dragend',
        end: () => drag(document.body, 'dragend', filesPayload(makeFile('a.pdf'))),
      },
      {
        name: 'a dragleave out of the window',
        end: () => drag(document.body, 'dragleave', filesPayload(makeFile('a.pdf'))),
      },
      { name: 'Escape', end: () => fireEvent.keyDown(document.body, { key: 'Escape' }) },
    ])(
      'sets data-document-dragging while files are over the document and clears it on $name',
      async ({ end }) => {
        await render(<Upload />)
        expect(root()).not.toHaveAttribute('data-document-dragging')
        await drag(document.body, 'dragenter', filesPayload(makeFile('a.pdf')))
        expect(root()).toHaveAttribute('data-document-dragging')
        expect(dropzone()).not.toHaveAttribute('data-dragging')
        await end()
        expect(root()).not.toHaveAttribute('data-document-dragging')
      },
    )
  })

  describe('prop: preventDocumentDrop', () => {
    it('prevents a file dragover and drop outside every Dropzone by default', async () => {
      const onValueChange = vi.fn()
      await render(
        <div>
          <Upload rootProps={{ onValueChange }} />
          <p data-testid="outside">elsewhere</p>
        </div>,
      )
      const payload = filesPayload(makeFile('a.pdf'))
      const over = await drag(screen.getByTestId('outside'), 'dragover', payload)
      expect(over.defaultPrevented).toBe(true)
      const event = await drag(screen.getByTestId('outside'), 'drop', payload)
      await settle()
      expect(event.defaultPrevented).toBe(true)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it.each([
      { name: 'a textarea', field: <textarea data-testid="editable" /> },
      { name: 'a text input', field: <input type="text" data-testid="editable" /> },
    ])('leaves a drop into $name alone', async ({ field }) => {
      await render(
        <div>
          <Upload />
          {field}
        </div>,
      )
      const payload = filesPayload(makeFile('a.pdf'))
      const over = await drag(screen.getByTestId('editable'), 'dragover', payload)
      expect(over.defaultPrevented).toBe(false)
      const event = await drag(screen.getByTestId('editable'), 'drop', payload)
      expect(event.defaultPrevented).toBe(false)
    })

    it('leaves a text drop outside the Dropzone alone', async () => {
      await render(<Upload />)
      const event = await drag(document.body, 'drop', { text: 'hello' })
      expect(event.defaultPrevented).toBe(false)
    })

    it('prevents nothing with preventDocumentDrop={false}', async () => {
      await render(<Upload rootProps={{ preventDocumentDrop: false }} />)
      const event = await drag(document.body, 'drop', filesPayload(makeFile('a.pdf')))
      expect(event.defaultPrevented).toBe(false)
    })

    it('prevents nothing while disabled', async () => {
      await render(<Upload rootProps={{ disabled: true }} />)
      const event = await drag(document.body, 'drop', filesPayload(makeFile('a.pdf')))
      expect(event.defaultPrevented).toBe(false)
    })

    it('stops preventing once unmounted', async () => {
      const { unmount } = await render(<Upload />)
      const before = await drag(document.body, 'drop', filesPayload(makeFile('a.pdf')))
      expect(before.defaultPrevented).toBe(true)
      unmount()
      const after = await drag(document.body, 'drop', filesPayload(makeFile('a.pdf')))
      expect(after.defaultPrevented).toBe(false)
    })
  })

  describe('paste', () => {
    it('adds pasted files while the Dropzone is focused, with reason input-paste', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Upload rootProps={{ onValueChange }} />)
      await user.keyboard('{Tab}')
      expect(dropzone()).toHaveFocus()
      const screenshot = makeFile('screenshot.png')
      const event = await paste(dropzone(), filesPayload(screenshot))
      expect(event.defaultPrevented).toBe(true)
      expect(onValueChange.mock.calls[0][0]).toEqual([screenshot])
      expect(onValueChange.mock.calls[0][1].reason).toBe('input-paste')
    })

    it('leaves a text paste into an input inside the Root alone', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Upload rootProps={{ onValueChange }} extra={<input type="text" data-testid="text" />} />,
      )
      await user.click(screen.getByTestId('text'))
      const event = await paste(screen.getByTestId('text'), { text: 'hello' })
      expect(event.defaultPrevented).toBe(false)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('leaves a paste of text and a picture of it into a textarea inside the Root to the textarea', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Upload rootProps={{ onValueChange }} extra={<textarea data-testid="composer" />} />,
      )
      await user.click(screen.getByTestId('composer'))
      const event = await paste(screen.getByTestId('composer'), {
        ...filesPayload(makeFile('image.png')),
        text: 'Q1\t1200\nQ2\t1350',
      })
      expect(event.defaultPrevented).toBe(false)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it.each([
      { name: 'their names', text: 'report.pdf\rchart.png' },
      { name: 'their paths', text: '/Users/me/report.pdf\nC:\\Users\\me\\chart.png' },
      { name: 'their file URLs', text: 'file:///home/me/report.pdf\nfile:///home/me/chart.png' },
    ])(
      'adds files pasted into a textarea inside the Root when the text holds only $name',
      async ({ text }) => {
        const onValueChange = vi.fn()
        const { user } = await render(
          <Upload
            rootProps={{ multiple: true, onValueChange }}
            extra={<textarea data-testid="composer" />}
          />,
        )
        await user.click(screen.getByTestId('composer'))
        const report = makeFile('report.pdf', { type: 'application/pdf' })
        const chart = makeFile('chart.png')
        const event = await paste(screen.getByTestId('composer'), {
          ...filesPayload(report, chart),
          text,
        })
        expect(event.defaultPrevented).toBe(true)
        expect(onValueChange.mock.calls[0][0]).toEqual([report, chart])
      },
    )

    it('adds files pasted with text while the Dropzone is focused', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Upload rootProps={{ onValueChange }} />)
      await user.keyboard('{Tab}')
      expect(dropzone()).toHaveFocus()
      const picture = makeFile('image.png')
      const event = await paste(dropzone(), { ...filesPayload(picture), text: 'Q1\t1200' })
      expect(event.defaultPrevented).toBe(true)
      expect(onValueChange.mock.calls[0][0]).toEqual([picture])
    })

    it('adds a file pasted into a textarea inside a Dropzone with openOnPress={false}', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Upload
          rootProps={{ onValueChange }}
          dropzoneProps={{ openOnPress: false }}
          dropzoneContent={<textarea data-testid="composer" />}
        />,
      )
      await user.click(screen.getByTestId('composer'))
      const screenshot = makeFile('screenshot.png')
      await paste(screen.getByTestId('composer'), filesPayload(screenshot))
      expect(onValueChange.mock.calls[0][0]).toEqual([screenshot])
    })

    it('ignores a paste while focus is outside the Root', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <div>
          <Upload rootProps={{ onValueChange }} />
          <button type="button">outside</button>
        </div>,
      )
      await user.click(screen.getByText('outside'))
      const event = await paste(screen.getByText('outside'), filesPayload(makeFile('a.png')))
      expect(event.defaultPrevented).toBe(false)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('ignores a paste with allowPaste={false}', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Upload rootProps={{ allowPaste: false, onValueChange }} />)
      await user.keyboard('{Tab}')
      const event = await paste(dropzone(), filesPayload(makeFile('a.png')))
      expect(event.defaultPrevented).toBe(false)
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('ItemRemove', () => {
    it('is a type="button" button named "Remove {name}", or by its text', async () => {
      const { setProps } = await render(
        <Upload rootProps={{ defaultValue: [makeFile('report.pdf')] }} />,
      )
      const remove = screen.getByRole('button', { name: 'Remove report.pdf' })
      expect(remove).toBe(removes()[0])
      expect(remove.tagName).toBe('BUTTON')
      expect(remove).toHaveAttribute('type', 'button')

      await setProps({ removeProps: { children: 'Delete' } })
      expect(screen.getByRole('button', { name: 'Delete' })).toBe(removes()[0])
      expect(removes()[0]).not.toHaveAttribute('aria-label')
    })

    it('removes only its file when two files share a name, with reason item-remove-press', async () => {
      const onValueChange = vi.fn()
      const first = makeFile('report.pdf', { size: 10 })
      const second = makeFile('report.pdf', { size: 20 })
      const { user } = await render(
        <Upload rootProps={{ multiple: true, defaultValue: [first, second], onValueChange }} />,
      )
      await user.click(removes()[1])
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toHaveLength(1)
      expect(onValueChange.mock.calls[0][0][0]).toBe(first)
      expect(onValueChange.mock.calls[0][1].reason).toBe('item-remove-press')
      expect(onValueChange.mock.calls[0][1].removed).toHaveLength(1)
      expect(onValueChange.mock.calls[0][1].removed[0]).toBe(second)
      expect(onValueChange.mock.calls[0][1].added).toEqual([])
      expect(names()).toEqual(['report.pdf'])
    })

    it('moves focus to the next remove button, then the previous one, then the Dropzone', async () => {
      const { user } = await render(
        <Upload
          rootProps={{
            multiple: true,
            defaultValue: [makeFile('a.pdf'), makeFile('b.pdf'), makeFile('c.pdf')],
          }}
        />,
      )
      await user.click(screen.getByRole('button', { name: 'Remove b.pdf' }))
      expect(names()).toEqual(['a.pdf', 'c.pdf'])
      expect(screen.getByRole('button', { name: 'Remove c.pdf' })).toHaveFocus()

      await user.click(screen.getByRole('button', { name: 'Remove c.pdf' }))
      expect(screen.getByRole('button', { name: 'Remove a.pdf' })).toHaveFocus()

      await user.click(screen.getByRole('button', { name: 'Remove a.pdf' }))
      expect(names()).toEqual([])
      expect(dropzone()).toHaveFocus()
    })

    it('moves focus to the Trigger after the last removal when there is no Dropzone', async () => {
      const { user } = await render(
        <Upload
          dropzone={false}
          trigger="outside"
          rootProps={{ defaultValue: [makeFile('a.pdf')] }}
        />,
      )
      await user.click(removes()[0])
      expect(screen.getByTestId('trigger')).toHaveFocus()
    })
  })

  describe('Clear', () => {
    it('is a type="button" button named "Remove all files", or by its text', async () => {
      const { setProps } = await render(
        <Upload clear rootProps={{ defaultValue: [makeFile('a.pdf')] }} />,
      )
      const clear = screen.getByRole('button', { name: 'Remove all files' })
      expect(clear).toBe(screen.getByTestId('clear'))
      expect(clear.tagName).toBe('BUTTON')
      expect(clear).toHaveAttribute('type', 'button')

      await setProps({ clearProps: { children: 'Start over' } })
      expect(screen.getByRole('button', { name: 'Start over' })).toBe(screen.getByTestId('clear'))
      expect(screen.getByTestId('clear')).not.toHaveAttribute('aria-label')
    })

    it('empties the value and the rejections with reason clear-press and keeps focus', async () => {
      const onValueChange = vi.fn()
      const a = makeFile('a.png')
      const b = makeFile('b.png')
      const { user } = await render(
        <Upload
          clear
          rootProps={{ multiple: true, accept: 'image/*', defaultValue: [a, b], onValueChange }}
        />,
      )
      await pick([makeFile('report.pdf')])
      expect(rejectedNames()).toEqual(['report.pdf'])
      const clear = screen.getByTestId('clear')
      expect(clear).not.toHaveAttribute('aria-disabled')

      await user.click(clear)
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toEqual([])
      expect(onValueChange.mock.calls[0][1].reason).toBe('clear-press')
      expect(onValueChange.mock.calls[0][1].removed).toEqual([a, b])
      expect(names()).toEqual([])
      expect(rejectedNames()).toEqual([])
      expect(clear).toHaveFocus()
      expect(clear).toHaveAttribute('aria-disabled', 'true')
      expect(clear).toHaveAttribute('data-disabled')
    })

    it('is disabled but focusable while there are no files and no rejections', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Upload clear rootProps={{ onValueChange }} />)
      const clear = screen.getByTestId('clear')
      expect(clear).toHaveAttribute('aria-disabled', 'true')
      expect(clear).toHaveAttribute('data-disabled')
      expect(clear).not.toBeDisabled()
      await user.click(clear)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('clears rejections alone without a value change', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Upload clear rootProps={{ accept: 'image/*', onValueChange }} />,
      )
      await pick([makeFile('report.pdf')])
      const clear = screen.getByTestId('clear')
      expect(clear).not.toHaveAttribute('aria-disabled')
      await user.click(clear)
      expect(rejectedNames()).toEqual([])
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('Item', () => {
    it('renders the List as a list and every Item as a listitem in the order of the value', async () => {
      await render(
        <Upload
          rootProps={{ multiple: true, defaultValue: [makeFile('b.pdf'), makeFile('a.pdf')] }}
        />,
      )
      expect(screen.getByTestId('list').tagName).toBe('UL')
      expect(screen.getAllByTestId('item').map((item) => item.tagName)).toEqual(['LI', 'LI'])
      expect(names()).toEqual(['b.pdf', 'a.pdf'])
    })

    it('sets data-status from status', async () => {
      await render(
        <Upload itemStatus="uploading" rootProps={{ defaultValue: [makeFile('a.pdf')] }} />,
      )
      expect(screen.getByTestId('item')).toHaveAttribute('data-status', 'uploading')
    })
  })

  describe('ItemSize', () => {
    it.each([
      { name: '0 bytes', bytes: 0, amount: 0, unit: 'byte' },
      { name: '999 bytes', bytes: 999, amount: 999, unit: 'byte' },
      { name: '1000 bytes', bytes: 1000, amount: 1, unit: 'kilobyte' },
      { name: '1 234 567 bytes', bytes: 1_234_567, amount: 1.234567, unit: 'megabyte' },
      { name: '10^15 bytes', bytes: 10 ** 15, amount: 1, unit: 'petabyte' },
    ])('formats $name in decimal units in en-US', async ({ bytes, amount, unit }) => {
      await render(
        <Upload
          rootProps={{ locale: 'en-US', defaultValue: [makeFile('a.pdf', { size: bytes })] }}
        />,
      )
      expect(screen.getByTestId('item-size').textContent).toBe(formatSize(amount, unit, 'en-US'))
    })

    it('reads 1.23 MB for 1 234 567 bytes in en-US', async () => {
      await render(
        <Upload
          rootProps={{ locale: 'en-US', defaultValue: [makeFile('a.pdf', { size: 1_234_567 })] }}
        />,
      )
      expect(screen.getByTestId('item-size').textContent).toBe(
        formatSize(1.23, 'megabyte', 'en-US'),
      )
    })

    it('formats with locale', async () => {
      await render(
        <Upload
          rootProps={{ locale: 'de-DE', defaultValue: [makeFile('a.pdf', { size: 2_500_000 })] }}
        />,
      )
      expect(screen.getByTestId('item-size').textContent).toBe(formatSize(2.5, 'megabyte', 'de-DE'))
    })

    it('formats with the runtime default locale without locale', async () => {
      await render(
        <Upload rootProps={{ defaultValue: [makeFile('a.pdf', { size: 1_234_567 })] }} />,
      )
      expect(screen.getByTestId('item-size').textContent).toBe(formatSize(1.234567, 'megabyte'))
    })

    it('passes the formatted size and the bytes to a children function', async () => {
      await render(
        <Upload
          rootProps={{ locale: 'en-US', defaultValue: [makeFile('a.pdf', { size: 1000 })] }}
          sizeChildren={(formatted, bytes) => `${formatted}|${bytes}`}
        />,
      )
      expect(screen.getByTestId('item-size').textContent).toBe(
        `${formatSize(1, 'kilobyte', 'en-US')}|1000`,
      )
    })
  })

  describe('ItemName', () => {
    it('renders the file name', async () => {
      await render(<Upload rootProps={{ defaultValue: [makeFile('Quarterly report.pdf')] }} />)
      expect(screen.getByTestId('item-name').textContent).toBe('Quarterly report.pdf')
    })
  })

  describe('ItemPreview', () => {
    it('creates an object URL for an image file after mount and revokes it when the item unmounts', async () => {
      const urls = spyObjectUrls()
      const photo = new File([PNG_BYTES], 'photo.png', { type: 'image/png', lastModified: 1 })
      const { user } = await render(<Upload preview rootProps={{ defaultValue: [photo] }} />)
      await waitFor(() => {
        expect(urls.create).toHaveBeenCalled()
      })
      expect(urls.create.mock.calls.map((call) => call[0])).toEqual(
        urls.create.mock.calls.map(() => photo),
      )
      const created = urls.create.mock.results.map((result) => result.value as string)
      const live = created[created.length - 1]
      expect(urls.revoke.mock.calls.map((call) => call[0])).not.toContain(live)

      await user.click(removes()[0])
      expect(urls.revoke.mock.calls.map((call) => call[0]).toSorted()).toEqual(created.toSorted())
    })

    it('revokes every object URL it created when the component unmounts', async () => {
      const urls = spyObjectUrls()
      const photo = new File([PNG_BYTES], 'photo.png', { type: 'image/png', lastModified: 1 })
      const { unmount } = await render(<Upload preview rootProps={{ defaultValue: [photo] }} />)
      await waitFor(() => {
        expect(urls.create).toHaveBeenCalled()
      })
      const created = urls.create.mock.results.map((result) => result.value as string)
      expect(urls.revoke.mock.calls.map((call) => call[0])).not.toContain(
        created[created.length - 1],
      )
      unmount()
      expect(urls.revoke.mock.calls.map((call) => call[0]).toSorted()).toEqual(created.toSorted())
    })

    it('renders nothing and creates no object URL for a PDF', async () => {
      const urls = spyObjectUrls()
      await render(<Upload preview rootProps={{ defaultValue: [makeFile('report.pdf')] }} />)
      await settle()
      expect(screen.queryByTestId('item-preview')).toBe(null)
      expect(document.querySelector('img')).toBe(null)
      expect(urls.create).not.toHaveBeenCalled()
    })

    it.skipIf(isJSDOM)(
      'renders an img with the object URL and alt="" once the image loads',
      async () => {
        const urls = spyObjectUrls()
        const photo = new File([PNG_BYTES], 'photo.png', { type: 'image/png', lastModified: 1 })
        await render(<Upload preview rootProps={{ defaultValue: [photo] }} />)
        await waitFor(() => {
          expect(screen.getByTestId('item-preview')).toHaveAttribute('data-status', 'loaded')
        })
        const image = screen.getByTestId('item-preview')
        expect(image.tagName).toBe('IMG')
        const created = urls.create.mock.results.map((result) => result.value as string)
        expect(image).toHaveAttribute('src', created[created.length - 1])
        expect(image).toHaveAttribute('alt', '')
      },
    )
  })

  describe('prop: actionsRef', () => {
    it('adds files as a pick does, with reason imperative-action', async () => {
      const actionsRef = { current: null as { add(files: File[]): void } | null }
      const onValueChange = vi.fn()
      const a = makeFile('a.pdf')
      const b = makeFile('b.pdf')
      await render(
        <Upload rootProps={{ actionsRef, multiple: true, defaultValue: [a], onValueChange }} />,
      )

      await act(async () => {
        actionsRef.current!.add([b])
      })
      await settle()
      expect(names()).toEqual(['a.pdf', 'b.pdf'])
      expect(onValueChange.mock.calls[0][1].reason).toBe('imperative-action')
      expect(announced()).toBe('b.pdf added')
    })

    it('rejects an added file that fails a check, with reason imperative-action', async () => {
      const actionsRef = { current: null as { add(files: File[]): void } | null }
      const onValueChange = vi.fn()
      const onFileReject = vi.fn()
      await render(
        <Upload rootProps={{ actionsRef, accept: 'image/*', onValueChange, onFileReject }} />,
      )

      await act(async () => {
        actionsRef.current!.add([makeFile('report.pdf')])
      })
      await settle()
      expect(names()).toEqual([])
      expect(rejectedNames()).toEqual(['report.pdf'])
      expect(onFileReject.mock.calls[0][1].reason).toBe('imperative-action')
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('announcements', () => {
    it('renders one polite, atomic status region that is empty on mount', async () => {
      await render(<Upload rootProps={{ defaultValue: [makeFile('a.pdf')] }} />)
      expect(root().querySelectorAll('[role="status"]')).toHaveLength(1)
      expect(status()).toHaveAttribute('aria-live', 'polite')
      expect(status()).toHaveAttribute('aria-atomic', 'true')
      await settle()
      expect(announced()).toBe('')
    })

    it('announces "{count} files added" and "{name} added"', async () => {
      await render(<Upload rootProps={{ multiple: true }} />)
      await pick([makeFile('a.pdf'), makeFile('b.pdf')])
      await waitFor(() => {
        expect(announced()).toBe('2 files added')
      })
      await pick([makeFile('report.pdf')])
      await waitFor(() => {
        expect(announced()).toBe('report.pdf added')
      })
    })

    it('announces a removal and a clear, and stays mounted when empty', async () => {
      const { user } = await render(
        <Upload
          clear
          rootProps={{
            multiple: true,
            defaultValue: [makeFile('report.pdf'), makeFile('b.pdf'), makeFile('c.pdf')],
          }}
        />,
      )
      await user.click(screen.getByRole('button', { name: 'Remove report.pdf' }))
      await waitFor(() => {
        expect(announced()).toBe('report.pdf removed')
      })
      await user.click(screen.getByTestId('clear'))
      await waitFor(() => {
        expect(announced()).toBe('All files removed')
      })
      expect(status()).toBeInTheDocument()
    })

    it('announces a rejection with its reason, and "{count} files were not added"', async () => {
      await render(<Upload rootProps={{ multiple: true, accept: 'image/*' }} />)
      await pick([makeFile('report.pdf')])
      await waitFor(() => {
        expect(announced()).toBe('report.pdf was not added: File type not accepted')
      })
      await pick([makeFile('a.pdf'), makeFile('b.pdf')])
      await waitFor(() => {
        expect(announced()).toBe('2 files were not added')
      })
    })

    it('announces the added files first, then the rejection', async () => {
      await render(<Upload rootProps={{ multiple: true, accept: 'image/*' }} />)
      await pick([makeFile('a.png'), makeFile('report.pdf'), makeFile('b.png')])
      await waitFor(() => {
        expect(announced()).toBe('2 files added. report.pdf was not added: File type not accepted')
      })
    })

    it('changes the region text when the same text is announced twice', async () => {
      const { user } = await render(
        <Upload
          rootProps={{
            multiple: true,
            defaultValue: [
              makeFile('report.pdf', { size: 1 }),
              makeFile('report.pdf', { size: 2 }),
            ],
          }}
        />,
      )
      await user.click(removes()[0])
      await waitFor(() => {
        expect(announced()).toBe('report.pdf removed')
      })
      await settle()
      const records: MutationRecord[] = []
      const observer = new MutationObserver((list) => records.push(...list))
      observer.observe(status(), { subtree: true, childList: true, characterData: true })
      onTestFinished(() => observer.disconnect())

      await user.click(removes()[0])
      await settle()
      records.push(...observer.takeRecords())
      expect(records.length).toBeGreaterThan(0)
      expect(announced()).toBe('report.pdf removed')
    })

    it('does not announce a controlled update', async () => {
      const { setProps } = await render(<Upload rootProps={{ value: [] }} />)
      await setProps({ rootProps: { value: [makeFile('a.pdf')] } })
      await settle()
      expect(names()).toEqual(['a.pdf'])
      expect(announced()).toBe('')
    })

    it('does not announce drag enter and leave by default', async () => {
      await render(<Upload />)
      await drag(dropzone(), 'dragenter', filesPayload(makeFile('a.pdf')))
      await settle()
      expect(dropzone()).toHaveAttribute('data-dragging')
      expect(announced()).toBe('')
    })
  })

  describe('prop: labels', () => {
    const labels = {
      remove: 'Delete {name}',
      dismiss: 'Forget {name}',
      clear: 'Empty the list',
      added: '{count} in',
      addedOne: '{name} in',
      removed: '{name} out',
      cleared: 'Nothing left',
      rejected: '{count} refused',
      rejectedOne: '{name} refused, {reason}',
      invalidType: 'Wrong kind',
      tooLarge: 'At most {maxSize}',
      tooSmall: 'At least {minSize}',
      tooMany: 'No more than {maxFiles}',
      tooManyOne: 'Just one',
      duplicate: 'Seen before',
      dragEnter: 'Files over the zone',
    }

    it('overrides the names of ItemRemove and Clear', async () => {
      await render(
        <Upload
          clear
          rootProps={{ labels, accept: 'image/*', defaultValue: [makeFile('a.png')] }}
        />,
      )
      await pick([makeFile('report.pdf')])
      expect(screen.getByRole('button', { name: 'Delete a.png' })).toBe(removes()[0])
      expect(screen.getByRole('button', { name: 'Forget report.pdf' })).toBe(
        screen.getByTestId('rejected-remove'),
      )
      expect(screen.getByRole('button', { name: 'Empty the list' })).toBe(
        screen.getByTestId('clear'),
      )
    })

    it('overrides every rejection message', async () => {
      await render(
        <Upload
          rootProps={{
            labels,
            multiple: true,
            maxFiles: 5,
            accept: '.pdf',
            maxSize: 1000,
            minSize: 10,
            defaultValue: [makeFile('a.pdf')],
          }}
        />,
      )
      await pick([
        makeFile('photo.png'),
        makeFile('big.pdf', { size: 2000 }),
        makeFile('tiny.pdf', { size: 1 }),
        makeFile('a.pdf'),
      ])
      expect(rejectedErrors()).toEqual([
        'Wrong kind',
        `At most ${formatSize(1, 'kilobyte')}`,
        `At least ${formatSize(10, 'byte')}`,
        'Seen before',
      ])
    })

    it('overrides the too-many-files messages', async () => {
      const { setProps } = await render(<Upload rootProps={{ labels }} />)
      await pick([makeFile('a.pdf'), makeFile('b.pdf')])
      expect(rejectedErrors()).toEqual(['Just one', 'Just one'])

      await setProps({ rootProps: { labels, multiple: true, maxFiles: 2 } })
      await pick([makeFile('c.pdf'), makeFile('d.pdf'), makeFile('e.pdf')])
      expect(rejectedErrors()).toEqual(['No more than 2'])
    })

    it('overrides every announcement', async () => {
      const { user } = await render(
        <Upload clear rootProps={{ labels, multiple: true, accept: 'image/*' }} />,
      )
      await pick([makeFile('a.png'), makeFile('b.png')])
      await waitFor(() => {
        expect(announced()).toBe('2 in')
      })
      await pick([makeFile('c.png')])
      await waitFor(() => {
        expect(announced()).toBe('c.png in')
      })
      await pick([makeFile('report.pdf')])
      await waitFor(() => {
        expect(announced()).toBe('report.pdf refused, Wrong kind')
      })
      await pick([makeFile('x.pdf'), makeFile('y.pdf')])
      await waitFor(() => {
        expect(announced()).toBe('2 refused')
      })
      await user.click(screen.getByRole('button', { name: 'Delete a.png' }))
      await waitFor(() => {
        expect(announced()).toBe('a.png out')
      })
      await user.click(screen.getByTestId('clear'))
      await waitFor(() => {
        expect(announced()).toBe('Nothing left')
      })
    })

    it('announces drag enter when labels.dragEnter is set', async () => {
      await render(<Upload rootProps={{ labels }} />)
      await drag(dropzone(), 'dragenter', filesPayload(makeFile('a.pdf')))
      await waitFor(() => {
        expect(announced()).toBe('Files over the zone')
      })
    })
  })

  describe('prop: disabled', () => {
    it('takes the Dropzone and the Trigger out of the tab order', async () => {
      await render(<Upload trigger="outside" rootProps={{ disabled: true }} />)
      expect(dropzone()).toHaveAttribute('tabindex', '-1')
      expect(dropzone()).toHaveAttribute('aria-disabled', 'true')
      expect(dropzone()).toHaveAttribute('data-disabled')
      expect(screen.getByTestId('trigger')).toBeDisabled()
      expect(root()).toHaveAttribute('data-disabled')
      expect(input()).toBeDisabled()
    })

    it('ignores presses, drops and pastes', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Upload
          rootProps={{ disabled: true, onValueChange }}
          extra={<input type="text" data-testid="text" />}
        />,
      )
      const opened = watchPicker()
      await user.click(dropzone())
      expect(opened()).toBe(0)

      const over = await drag(dropzone(), 'dragover', filesPayload(makeFile('a.pdf')))
      expect(over.dataTransfer.dropEffect).toBe('none')
      await dropOn(dropzone(), filesPayload(makeFile('a.pdf')))

      await user.click(screen.getByTestId('text'))
      await paste(screen.getByTestId('text'), filesPayload(makeFile('b.png')))
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('disables ItemRemove and Clear', async () => {
      await render(
        <Upload clear rootProps={{ disabled: true, defaultValue: [makeFile('a.pdf')] }} />,
      )
      expect(removes()[0]).toBeDisabled()
      expect(removes()[0]).toHaveAttribute('data-disabled')
      expect(screen.getByTestId('clear')).toHaveAttribute('data-disabled')
      expect(screen.getByTestId('item')).toHaveAttribute('data-disabled')
    })

    it('submits nothing', async () => {
      await render(
        <form data-testid="form">
          <Upload
            rootProps={{ name: 'attachments', disabled: true, defaultValue: [makeFile('a.pdf')] }}
          />
        </form>,
      )
      expect(submitted('attachments')).toEqual([])
    })
  })

  describe('prop: readOnly', () => {
    it('keeps the Dropzone and the Trigger focusable with aria-disabled', async () => {
      await render(<Upload trigger="outside" rootProps={{ readOnly: true }} />)
      expect(dropzone()).toHaveAttribute('tabindex', '0')
      expect(dropzone()).toHaveAttribute('aria-disabled', 'true')
      expect(dropzone()).toHaveAttribute('data-readonly')
      expect(screen.getByTestId('trigger')).not.toBeDisabled()
      expect(screen.getByTestId('trigger')).toHaveAttribute('aria-disabled', 'true')
      expect(root()).toHaveAttribute('data-readonly')
      expect(input()).not.toBeDisabled()
    })

    it('opens no picker from a press, Enter, the Trigger or a label click', async () => {
      const { user } = await render(
        <Field.Root>
          <Field.Label data-testid="label">Attachments</Field.Label>
          <Upload trigger="outside" rootProps={{ readOnly: true }} />
        </Field.Root>,
      )
      const opened = watchPicker()
      await user.click(dropzone())
      await user.keyboard('{Enter}')
      await user.click(screen.getByTestId('trigger'))
      await user.click(screen.getByTestId('label'))
      expect(opened()).toBe(0)
    })

    it('changes nothing by pick, drop, paste, remove or clear', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Upload
          clear
          rootProps={{
            readOnly: true,
            multiple: true,
            defaultValue: [makeFile('a.pdf')],
            onValueChange,
          }}
        />,
      )
      await pick([makeFile('b.pdf')])
      const over = await drag(dropzone(), 'dragover', filesPayload(makeFile('c.pdf')))
      expect(over.dataTransfer.dropEffect).toBe('none')
      await dropOn(dropzone(), filesPayload(makeFile('c.pdf')))
      await user.click(dropzone())
      await paste(dropzone(), filesPayload(makeFile('d.png')))

      expect(removes()[0]).toHaveAttribute('aria-disabled', 'true')
      await user.click(removes()[0])
      expect(screen.getByTestId('clear')).toHaveAttribute('aria-disabled', 'true')
      await user.click(screen.getByTestId('clear'))

      expect(onValueChange).not.toHaveBeenCalled()
      expect(names()).toEqual(['a.pdf'])
    })

    it.skipIf(isJSDOM)('submits the files', async () => {
      await render(
        <form data-testid="form">
          <Upload
            rootProps={{ name: 'attachments', readOnly: true, defaultValue: [makeFile('a.pdf')] }}
          />
        </form>,
      )
      expect(submitted('attachments')).toEqual(['a.pdf'])
    })
  })

  describe('forms', () => {
    it.skipIf(isJSDOM)(
      'submits exactly the value after a drop, a paste, a removal and a clear',
      async () => {
        const { user } = await render(
          <form data-testid="form">
            <Upload clear rootProps={{ name: 'attachments', multiple: true }} />
          </form>,
        )
        await dropOn(dropzone(), filesPayload(makeFile('a.pdf'), makeFile('b.pdf')))
        expect(submitted('attachments')).toEqual(['a.pdf', 'b.pdf'])

        dropzone().focus()
        await paste(dropzone(), filesPayload(makeFile('c.png')))
        expect(submitted('attachments')).toEqual(['a.pdf', 'b.pdf', 'c.png'])

        await user.click(screen.getByRole('button', { name: 'Remove a.pdf' }))
        expect(submitted('attachments')).toEqual(['b.pdf', 'c.png'])

        await user.click(screen.getByTestId('clear'))
        // An empty file input submits one empty entry (HTML's form data set).
        expect(submitted('attachments')).toEqual([''])
      },
    )

    it.skipIf(isJSDOM)('submits with the form named by form, from outside it', async () => {
      await render(
        <div>
          <form id="upload-form" data-testid="form" />
          <Upload rootProps={{ name: 'attachments', form: 'upload-form' }} />
        </div>,
      )
      await pick([makeFile('a.pdf')])
      expect(submitted('attachments')).toEqual(['a.pdf'])
    })

    it('restores defaultValue and clears the rejections on the form reset, with reason none and no announcement', async () => {
      const onValueChange = vi.fn()
      const a = makeFile('a.png')
      const { user } = await render(
        <form data-testid="form">
          <Upload
            rootProps={{
              name: 'attachments',
              multiple: true,
              accept: 'image/*',
              defaultValue: [a],
              onValueChange,
            }}
          />
          <button type="reset">reset</button>
        </form>,
      )
      await pick([makeFile('b.png'), makeFile('report.pdf')])
      expect(names()).toEqual(['a.png', 'b.png'])
      expect(rejectedNames()).toEqual(['report.pdf'])
      await waitFor(() => {
        expect(announced()).toBe('b.png added. report.pdf was not added: File type not accepted')
      })

      await user.click(screen.getByText('reset'))
      await settle()
      expect(names()).toEqual(['a.png'])
      expect(rejectedNames()).toEqual([])
      expect(onValueChange).toHaveBeenCalledTimes(2)
      expect(onValueChange.mock.calls[1][0]).toEqual([a])
      expect(onValueChange.mock.calls[1][1].reason).toBe('none')
      expect(announced()).toBe('b.png added. report.pdf was not added: File type not accepted')
    })

    it('keeps the value when an ancestor calls preventDefault()', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <form data-testid="form">
          <Upload
            rootProps={{
              name: 'attachments',
              multiple: true,
              accept: 'image/*',
              defaultValue: [makeFile('a.png')],
              onValueChange,
            }}
          />
          <button type="reset">reset</button>
        </form>,
      )
      await pick([makeFile('b.png'), makeFile('report.pdf')])
      expect(names()).toEqual(['a.png', 'b.png'])
      expect(rejectedNames()).toEqual(['report.pdf'])

      expect(await cancelledReset(() => user.click(screen.getByText('reset')))).toBe(1)
      expect(names()).toEqual(['a.png', 'b.png'])
      expect(rejectedNames()).toEqual(['report.pdf'])
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it.skipIf(isJSDOM)('rewrites the input with defaultValue after the form reset', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Upload
            rootProps={{ name: 'attachments', multiple: true, defaultValue: [makeFile('a.pdf')] }}
          />
          <button type="reset">reset</button>
        </form>,
      )
      await pick([makeFile('b.pdf')])
      expect(inputFiles()).toEqual(['a.pdf', 'b.pdf'])
      await user.click(screen.getByText('reset'))
      await settle()
      expect(inputFiles()).toEqual(['a.pdf'])
      expect(submitted('attachments')).toEqual(['a.pdf'])
    })

    it.skipIf(isJSDOM)(
      'refills the input after a form reset that leaves the value as it was',
      async () => {
        const onValueChange = vi.fn()
        const { user } = await render(
          <form data-testid="form">
            <Upload
              rootProps={{ name: 'attachments', defaultValue: [makeFile('a.pdf')], onValueChange }}
            />
            <button type="reset">reset</button>
          </form>,
        )
        expect(inputFiles()).toEqual(['a.pdf'])
        await user.click(screen.getByText('reset'))
        await settle()
        expect(onValueChange).not.toHaveBeenCalled()
        expect(inputFiles()).toEqual(['a.pdf'])
      },
    )

    it('does not submit the form from any of its buttons', async () => {
      const onSubmit = vi.fn((event: Event) => event.preventDefault())
      const { user } = await render(
        <form onSubmit={onSubmit}>
          <Upload
            clear
            trigger="outside"
            rootProps={{
              multiple: true,
              accept: 'image/*',
              defaultValue: [makeFile('a.png'), makeFile('b.png')],
            }}
          />
        </form>,
      )
      watchPicker()
      await pick([makeFile('report.pdf')])
      const buttons = Array.from(root().querySelectorAll('button'))
      expect(buttons.length).toBe(5)
      expect(buttons.map((button) => button.getAttribute('type'))).toEqual(
        buttons.map(() => 'button'),
      )
      await user.click(screen.getByTestId('trigger'))
      await user.click(screen.getByTestId('rejected-remove'))
      await user.click(removes()[0])
      await user.click(screen.getByTestId('clear'))
      expect(onSubmit).not.toHaveBeenCalled()
    })
  })

  describe('Field and Form integration', () => {
    it('names the Dropzone by Field.Label and its content, and describes it by Field.Description', async () => {
      await render(
        <Field.Root name="attachments">
          <Field.Label data-testid="label">Attachments</Field.Label>
          <Upload />
          <Field.Description data-testid="description">PDF or images</Field.Description>
        </Field.Root>,
      )
      const labelledBy = dropzone().getAttribute('aria-labelledby')!.split(' ')
      expect(labelledBy).toEqual([screen.getByTestId('label').id, dropzone().id])
      expect(screen.getByRole('button', { name: 'Attachments Drag files here' })).toBe(dropzone())
      expect(dropzone()).not.toHaveAttribute('aria-label')
      expect(dropzone().getAttribute('aria-describedby')).toContain(
        screen.getByTestId('description').id,
      )
    })

    it('points Field.Label at the input, so a label click opens the picker once', async () => {
      const { user } = await render(
        <Field.Root>
          <Field.Label data-testid="label">Attachments</Field.Label>
          <Upload />
        </Field.Root>,
      )
      expect(screen.getByTestId('label').getAttribute('for')).toBe(input().id)
      expect(input().id).not.toBe('')
      const opened = watchPicker()
      await user.click(screen.getByTestId('label'))
      expect(opened()).toBe(1)
    })

    it('labels the Trigger when it is the only control', async () => {
      await render(
        <Field.Root>
          <Field.Label data-testid="label">Attachments</Field.Label>
          <Upload dropzone={false} trigger="outside" />
        </Field.Root>,
      )
      expect(screen.getByTestId('trigger').getAttribute('aria-labelledby')).toContain(
        screen.getByTestId('label').id,
      )
    })

    it('takes the Field name over its own', async () => {
      await render(
        <Field.Root name="documents">
          <Upload rootProps={{ name: 'other' }} />
        </Field.Root>,
      )
      expect(input()).toHaveAttribute('name', 'documents')
    })

    it('is disabled by a disabled Field', async () => {
      await render(
        <Field.Root disabled>
          <Upload />
        </Field.Root>,
      )
      expect(dropzone()).toHaveAttribute('tabindex', '-1')
      expect(dropzone()).toHaveAttribute('aria-disabled', 'true')
      expect(input()).toBeDisabled()
    })

    it('shows the Field state: filled and dirty after a pick', async () => {
      await render(
        <Field.Root name="attachments" data-testid="field">
          <Upload />
        </Field.Root>,
      )
      const field = screen.getByTestId('field')
      expect(field).not.toHaveAttribute('data-filled')
      expect(field).not.toHaveAttribute('data-dirty')
      await pick([makeFile('a.pdf')])
      expect(field).toHaveAttribute('data-filled')
      expect(field).toHaveAttribute('data-dirty')
      expect(root()).toHaveAttribute('data-filled')
    })

    it('blocks a required submit without files and focuses the Dropzone, with no aria-invalid', async () => {
      const onFormSubmit = vi.fn()
      const { user } = await render(
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="attachments" data-testid="field">
            <Upload rootProps={{ required: true }} />
            <Field.Error match="valueMissing" data-testid="error">
              Add a file
            </Field.Error>
          </Field.Root>
          <button type="submit">submit</button>
        </Form>,
      )
      expect(root()).toHaveAttribute('data-required')
      expect(screen.queryByTestId('error')).toBe(null)
      await user.click(screen.getByText('submit'))
      expect(onFormSubmit).not.toHaveBeenCalled()
      expect(screen.getByTestId('field')).toHaveAttribute('data-invalid')
      expect(screen.getByTestId('error')).not.toBe(null)
      expect(dropzone()).toHaveFocus()
      expect(dropzone()).not.toHaveAttribute('aria-invalid')
      expect(dropzone().getAttribute('aria-describedby')).toContain(screen.getByTestId('error').id)
    })

    it.skipIf(isJSDOM)('submits a required field once a file is picked', async () => {
      const onFormSubmit = vi.fn()
      const a = makeFile('a.pdf')
      const { user } = await render(
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="attachments" data-testid="field">
            <Upload rootProps={{ required: true }} />
          </Field.Root>
          <button type="submit">submit</button>
        </Form>,
      )
      await user.click(screen.getByText('submit'))
      expect(onFormSubmit).not.toHaveBeenCalled()
      await pick([a])
      await user.click(screen.getByText('submit'))
      expect(screen.getByTestId('field')).not.toHaveAttribute('data-invalid')
      expect(onFormSubmit).toHaveBeenCalledTimes(1)
      expect(onFormSubmit.mock.calls[0][0].attachments).toEqual([a])
    })

    it('passes the File[] to onFormSubmit under the name', async () => {
      const onFormSubmit = vi.fn()
      const a = makeFile('a.pdf')
      const b = makeFile('b.pdf')
      const { user } = await render(
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="attachments">
            <Upload rootProps={{ multiple: true }} />
          </Field.Root>
          <button type="submit">submit</button>
        </Form>,
      )
      await pick([a, b])
      await user.click(screen.getByText('submit'))
      expect(onFormSubmit).toHaveBeenCalledTimes(1)
      expect(onFormSubmit.mock.calls[0][0].attachments).toHaveLength(2)
      expect(onFormSubmit.mock.calls[0][0].attachments[0]).toBe(a)
      expect(onFormSubmit.mock.calls[0][0].attachments[1]).toBe(b)
    })

    it('passes the File[] to Field validate and revalidates after a drop as after a pick with validationMode="onChange"', async () => {
      const validate = vi.fn((value: unknown) =>
        (value as File[]).length < 2 ? 'Add at least two files' : null,
      )
      await render(
        <Field.Root
          name="attachments"
          validate={validate}
          validationMode="onChange"
          data-testid="field"
        >
          <Upload rootProps={{ multiple: true }} />
          <Field.Error data-testid="error" />
        </Field.Root>,
      )
      await pick([makeFile('a.pdf')])
      expect(screen.getByTestId('field')).toHaveAttribute('data-invalid')
      expect(screen.getByTestId('error').textContent).toBe('Add at least two files')
      expect(Array.isArray(validate.mock.lastCall![0])).toBe(true)

      await dropOn(dropzone(), filesPayload(makeFile('b.pdf')))
      expect(screen.getByTestId('field')).not.toHaveAttribute('data-invalid')
      expect((validate.mock.lastCall![0] as File[]).map((file) => file.name)).toEqual([
        'a.pdf',
        'b.pdf',
      ])
    })

    it('shows a Form error given for the name and describes the Dropzone with it', async () => {
      await render(
        <Form errors={{ attachments: 'The server refused the files' }}>
          <Field.Root name="attachments" data-testid="field">
            <Upload />
            <Field.Error data-testid="error" />
          </Field.Root>
        </Form>,
      )
      expect(screen.getByTestId('error').textContent).toBe('The server refused the files')
      expect(screen.getByTestId('field')).toHaveAttribute('data-invalid')
      expect(dropzone().getAttribute('aria-describedby')).toContain(screen.getByTestId('error').id)
      expect(dropzone()).not.toHaveAttribute('aria-invalid')
    })
  })
})
