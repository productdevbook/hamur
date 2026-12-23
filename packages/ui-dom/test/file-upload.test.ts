// @vitest-environment jsdom
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { getFileUploadModel, getFileUploadPath } from '@hamur/ui-core'
import type { FileUploadDragVerdict, FileUploadInput, FileUploadRejection } from '@hamur/ui-core'
import {
  FileUploadController,
  FileUploadDropzoneController,
  FileUploadPreviewController,
  getFileUploadClear,
  getFileUploadControlLabelledBy,
  getFileUploadItemRemove,
  isFileUploadButtonNamed,
  omitFalseAriaDisabled,
  readDataTransferFiles,
} from '../src/file-upload'
import type { FileUploadControllerParams, FileUploadValidate } from '../src/file-upload'

/**
 * The DOM glue of FileUpload without a framework: a small adapter holds the value, the
 * rejections and the flags, rebuilds the model, and binds the handlers to real elements. The
 * behavior tests cover the same paths through every adapter.
 */

const controllers: FileUploadController[] = []

afterEach(() => {
  controllers.splice(0).forEach((controller) => controller.dispose())
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

function file(name: string, { type = '', size = 10 } = {}) {
  return new File([new Uint8Array(size)], name, { type, lastModified: 1 })
}

function listen(element: EventTarget, props: Record<string, unknown>) {
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith('on') && typeof value === 'function') {
      element.addEventListener(key.slice(2).toLowerCase(), (event) => {
        ;(value as (event: Event & { currentTarget: EventTarget }) => void)(event as any)
      })
    }
  }
}

type Options = Partial<FileUploadInput> & {
  validate?: FileUploadValidate
  cancel?: boolean
  /** The app has not taken the change: the value stays as it was. */
  held?: boolean
  defaultValue?: File[]
  preventDocumentDrop?: boolean
}

function setup(options: Options = {}) {
  let value: File[] = options.value ? [...options.value] : [...(options.defaultValue ?? [])]
  let rejections: FileUploadRejection[] = []
  const flags = { dragging: false, documentDragging: false, processing: false }
  const onValueChange = vi.fn()
  const onFileReject = vi.fn()
  const input: FileUploadInput = {
    value,
    multiple: false,
    disabled: false,
    readOnly: false,
    required: false,
    locale: 'en-US',
    ...options,
  }
  let model = getFileUploadModel({ ...input, value, rejections })
  const rebuild = () => {
    model = getFileUploadModel({ ...input, value, rejections })
  }

  const params = (): FileUploadControllerParams => ({
    model,
    defaultValue: options.defaultValue ?? [],
    validate: options.validate,
    allowDrop: true,
    allowPaste: true,
    preventDocumentDrop: options.preventDocumentDrop ?? true,
    commit(next, details) {
      onValueChange(next, details)
      if (options.cancel) {
        details.cancel()
      }
      if (!details.isCanceled && !options.held) {
        value = next
        rebuild()
      }
    },
    setRejections(next) {
      rejections = next
      rebuild()
    },
    onFileReject,
    setDragging(next) {
      flags.dragging = next
    },
    setDocumentDragging(next) {
      flags.documentDragging = next
    },
    setProcessing(next) {
      flags.processing = next
    },
  })
  const controller = new FileUploadController(params)
  controllers.push(controller)

  const root = document.createElement('div')
  const zoneElement = document.createElement('div')
  zoneElement.innerHTML = '<span>Drag files here</span><label>Label</label>'
  const fileInput = document.createElement('input')
  fileInput.type = 'file'
  const status = document.createElement('div')
  root.append(zoneElement, fileInput, status)
  document.body.append(root)

  controller.setRootElement(root)
  controller.setStatusElement(status)
  controller.syncInput(fileInput)
  listen(
    root,
    controller.getRootProps({
      validateOnBlur: false,
      setFieldTouched: vi.fn(),
      setFieldFocused: vi.fn(),
      commitValidation: vi.fn(),
    }),
  )
  listen(
    fileInput,
    controller.getInputProps({
      id: 'input',
      name: 'files',
      form: undefined,
      directory: false,
      capture: undefined,
    }),
  )

  const zoneState: { dragging: boolean; verdict: FileUploadDragVerdict | null } = {
    dragging: false,
    verdict: null,
  }
  const zone = new FileUploadDropzoneController(() => ({
    root: controller,
    button: true,
    setDragState(dragging, verdict) {
      zoneState.dragging = dragging
      zoneState.verdict = verdict
    },
  }))
  zone.setElement(zoneElement)
  zoneElement.tabIndex = 0
  listen(zoneElement, zone.getProps())

  return {
    controller,
    zone,
    zoneElement,
    zoneState,
    fileInput,
    status,
    root,
    flags,
    onValueChange,
    onFileReject,
    get value() {
      return value
    },
    get rejections() {
      return rejections
    },
    get model() {
      return model
    },
  }
}

function pick(element: HTMLInputElement, files: File[]) {
  Object.defineProperty(element, 'files', { configurable: true, value: files })
  element.dispatchEvent(new Event('change', { bubbles: true }))
}

function transfer(files: File[], { entries }: { entries?: unknown[] } = {}) {
  const items = (entries ?? files).map((entry, index) => ({
    kind: 'file',
    type: files[index]?.type ?? '',
    getAsFile: () => files[index] ?? null,
    webkitGetAsEntry: () => (entries ? entries[index] : null),
  }))
  return { types: ['Files'], items, files, dropEffect: 'copy' } as unknown as DataTransfer
}

function dragEvent(type: string, data: DataTransfer) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'dataTransfer', { value: data })
  return event
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('FileUploadController', () => {
  it('adds picked files with reason input-change and the files added', () => {
    const t = setup({ multiple: true })
    const a = file('a.pdf')
    const b = file('b.pdf')
    pick(t.fileInput, [a, b])
    expect(t.value).toEqual([a, b])
    expect(t.onValueChange.mock.calls[0][1].reason).toBe('input-change')
    expect(t.onValueChange.mock.calls[0][1].added).toEqual([a, b])
    expect(t.status.textContent).toBe('2 files added')
  })

  it('keeps the value when the picker returns no files', () => {
    const a = file('a.pdf')
    const t = setup({ defaultValue: [a] })
    pick(t.fileInput, [])
    expect(t.onValueChange).not.toHaveBeenCalled()
    expect(t.value).toEqual([a])
  })

  it('rejects with onFileReject and leaves the value', () => {
    const t = setup({ accept: 'image/*' })
    pick(t.fileInput, [file('a.pdf', { type: 'application/pdf' })])
    expect(t.onValueChange).not.toHaveBeenCalled()
    expect(t.rejections[0].errors[0].code).toBe('file-invalid-type')
    expect(t.onFileReject.mock.calls[0][1].reason).toBe('input-change')
    expect(t.status.textContent).toBe('a.pdf was not added: File type not accepted')
  })

  it('makes the same announcement a new text', () => {
    const t = setup({ accept: 'image/*' })
    pick(t.fileInput, [file('a.pdf', { type: 'application/pdf' })])
    const first = t.status.textContent
    pick(t.fileInput, [file('a.pdf', { type: 'application/pdf' })])
    expect(t.status.textContent).not.toBe(first)
    expect(t.status.textContent!.replace(/⁠/g, '')).toBe(first)
  })

  it('waits for an asynchronous validate, marks processing, and queues the next attempt on the value it adds', async () => {
    let resolve!: (result: string | null) => void
    const validate: FileUploadValidate = (candidate) =>
      candidate.name === 'a.pdf' ? new Promise((done) => (resolve = done)) : null
    const t = setup({ multiple: true, validate })
    const a = file('a.pdf')
    const b = file('b.pdf')
    pick(t.fileInput, [a])
    expect(t.flags.processing).toBe(true)
    pick(t.fileInput, [b])
    expect(t.onValueChange).not.toHaveBeenCalled()
    resolve(null)
    await flush()
    expect(t.onValueChange.mock.calls.map((call) => call[0])).toEqual([[a], [a, b]])
    expect(t.flags.processing).toBe(false)
  })

  it('builds queued attempts on each other while the value is not rendered yet', async () => {
    let resolve!: (result: string | null) => void
    const validate: FileUploadValidate = (candidate) =>
      candidate.name === 'b.pdf' ? new Promise((done) => (resolve = done)) : null
    const t = setup({ multiple: true, held: true, validate })
    const [a, b, c] = [file('a.pdf'), file('b.pdf'), file('c.pdf')]
    pick(t.fileInput, [a])
    pick(t.fileInput, [b])
    pick(t.fileInput, [c])
    resolve(null)
    await flush()
    expect(t.onValueChange.mock.calls.map((call) => call[0])).toEqual([[a], [a, b], [a, b, c]])
  })

  it('forgets a change that was not taken once a waiting attempt is rejected', async () => {
    vi.useFakeTimers()
    onTestFinished(() => void vi.useRealTimers())
    let resolve!: (result: string | null) => void
    const validate: FileUploadValidate = (candidate) =>
      candidate.name === 'b.pdf' ? new Promise((done) => (resolve = done)) : null
    const t = setup({ multiple: true, held: true, validate })
    const [a, b, c] = [file('a.pdf'), file('b.pdf'), file('c.pdf')]
    pick(t.fileInput, [a])
    pick(t.fileInput, [b])
    vi.advanceTimersByTime(1000)
    resolve('Too large')
    await vi.advanceTimersByTimeAsync(0)
    expect(t.rejections[0].file).toBe(b)
    pick(t.fileInput, [c])
    expect(t.onValueChange.mock.calls.map((call) => call[0])).toEqual([[a], [c]])
  })

  it('adds an attempt validated for a while to the one before it', async () => {
    vi.useFakeTimers()
    onTestFinished(() => void vi.useRealTimers())
    let resolve!: (result: string | null) => void
    const validate: FileUploadValidate = (candidate) =>
      candidate.name === 'b.pdf' ? new Promise((done) => (resolve = done)) : null
    const t = setup({ multiple: true, held: true, validate })
    const [a, b] = [file('a.pdf'), file('b.pdf')]
    pick(t.fileInput, [a])
    pick(t.fileInput, [b])
    vi.advanceTimersByTime(1000)
    resolve(null)
    await vi.advanceTimersByTimeAsync(0)
    expect(t.onValueChange.mock.calls.map((call) => call[0])).toEqual([[a], [a, b]])
  })

  it('builds a later attempt on the value alone when the change was not taken', () => {
    vi.useFakeTimers()
    onTestFinished(() => void vi.useRealTimers())
    const t = setup({ multiple: true, held: true })
    const [a, b] = [file('a.pdf'), file('b.pdf')]
    pick(t.fileInput, [a])
    vi.advanceTimersByTime(0)
    pick(t.fileInput, [b])
    expect(t.onValueChange.mock.calls.map((call) => call[0])).toEqual([[a], [b]])
  })

  it('leaves no timer behind on dispose', () => {
    vi.useFakeTimers()
    onTestFinished(() => void vi.useRealTimers())
    const t = setup({ multiple: true })
    pick(t.fileInput, [file('a.pdf')])
    expect(vi.getTimerCount()).toBe(1)
    t.controller.dispose()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('rejects a file whose validate throws, with the error message', () => {
    const t = setup({
      validate: () => {
        throw new Error('Broken')
      },
    })
    pick(t.fileInput, [file('a.pdf')])
    expect(t.rejections[0].errors).toEqual([{ code: 'custom', message: 'Broken' }])
  })

  it('adds pasted files with reason input-paste and leaves a paste without files', () => {
    const t = setup()
    const a = file('a.png', { type: 'image/png' })
    const withFiles = new Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(withFiles, 'clipboardData', { value: transfer([a]) })
    t.zoneElement.dispatchEvent(withFiles)
    expect(withFiles.defaultPrevented).toBe(true)
    expect(t.onValueChange.mock.calls[0][1].reason).toBe('input-paste')

    const text = new Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(text, 'clipboardData', {
      value: { items: [{ kind: 'string', type: 'text/plain' }], files: [] },
    })
    t.zoneElement.dispatchEvent(text)
    expect(text.defaultPrevented).toBe(false)
    expect(t.onValueChange).toHaveBeenCalledTimes(1)
  })

  it('changes nothing while read-only', () => {
    const t = setup({ readOnly: true, multiple: true })
    pick(t.fileInput, [file('a.pdf')])
    t.zoneElement.dispatchEvent(dragEvent('drop', transfer([file('b.pdf')])))
    expect(t.onValueChange).not.toHaveBeenCalled()
  })

  it('restores defaultValue and clears the rejections on the form reset', async () => {
    const a = file('a.pdf')
    const form = document.createElement('form')
    document.body.append(form)
    const t = setup({ defaultValue: [a], multiple: true, accept: '.pdf' })
    form.append(t.root)
    t.controller.syncInput(t.fileInput)
    pick(t.fileInput, [file('b.pdf'), file('c.png')])
    expect(t.value).toHaveLength(2)
    expect(t.rejections).toHaveLength(1)
    form.reset()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(t.value).toEqual([a])
    expect(t.rejections).toEqual([])
    expect(t.onValueChange.mock.lastCall![1].reason).toBe('none')
  })

  it('moves focus after a removal to the next remove button, then the previous one, then the control', () => {
    const a = file('a')
    const b = file('b')
    const c = file('c')
    const t = setup({ multiple: true, defaultValue: [a, b, c] })
    const buttons = [a, b, c].map((item) => {
      const button = document.createElement('button')
      t.root.append(button)
      t.controller.registerRemove(button, false)
      listen(
        button,
        getFileUploadItemRemove({
          model: t.model,
          controller: t.controller,
          file: item,
          rejected: false,
          named: false,
          errorId: undefined,
        }).props,
      )
      return button
    })
    buttons[1].focus()
    buttons[1].click()
    expect(t.value).toEqual([a, c])
    expect(t.onValueChange.mock.calls[0][1].reason).toBe('item-remove-press')
    expect(document.activeElement).toBe(buttons[2])
    expect(t.status.textContent).toBe('b removed')
    buttons[1].remove()

    buttons[2].click()
    expect(document.activeElement).toBe(buttons[0])
    buttons[2].remove()
    buttons[0].click()
    expect(document.activeElement).toBe(t.zoneElement)
  })

  it('clears the value with reason clear-press', () => {
    const t = setup({ multiple: true, defaultValue: [file('a'), file('b')] })
    const clear = getFileUploadClear({ model: t.model, controller: t.controller, named: false })
    expect(clear.disabled).toBe(false)
    expect(clear.props['aria-label']).toBe('Remove all files')
    ;(clear.props.onClick as (event: Event) => void)(new Event('click'))
    expect(t.value).toEqual([])
    expect(t.onValueChange.mock.calls[0][1].reason).toBe('clear-press')
    expect(t.status.textContent).toBe('All files removed')
    expect(
      getFileUploadClear({ model: t.model, controller: t.controller, named: false }).disabled,
    ).toBe(true)
  })

  it('keeps the value when the change is canceled', () => {
    const t = setup({ cancel: true })
    pick(t.fileInput, [file('a.pdf')])
    expect(t.onValueChange).toHaveBeenCalledTimes(1)
    expect(t.value).toEqual([])
    expect(t.status.textContent).toBe('')
  })
})

describe('FileUploadDropzoneController', () => {
  it('keeps dragging while moving between children and ends on leave', () => {
    const t = setup({ accept: 'image/*' })
    const data = transfer([file('a.png', { type: 'image/png' })])
    const [child] = t.zoneElement.children
    const enter = dragEvent('dragenter', data)
    t.zoneElement.dispatchEvent(enter)
    expect(enter.defaultPrevented).toBe(true)
    expect(t.zoneState).toEqual({ dragging: true, verdict: 'accept' })
    expect(t.flags.dragging).toBe(true)
    child.dispatchEvent(dragEvent('dragenter', data))
    t.zoneElement.dispatchEvent(dragEvent('dragleave', data))
    expect(t.zoneState.dragging).toBe(true)
    child.dispatchEvent(dragEvent('dragleave', data))
    expect(t.zoneState).toEqual({ dragging: false, verdict: null })
    expect(t.flags.dragging).toBe(false)
  })

  it('sets the reject verdict and dropEffect none for a non-matching type', () => {
    const t = setup({ accept: 'image/*' })
    const data = transfer([file('a.pdf', { type: 'application/pdf' })])
    t.zoneElement.dispatchEvent(dragEvent('dragover', data))
    expect(t.zoneState.verdict).toBe('reject')
    expect(data.dropEffect).toBe('none')
  })

  it('adds dropped files with reason drop, and leaves a drop without files to the browser', () => {
    const t = setup()
    const a = file('a.pdf')
    const drop = dragEvent('drop', transfer([a]))
    t.zoneElement.dispatchEvent(drop)
    expect(drop.defaultPrevented).toBe(true)
    expect(t.onValueChange.mock.calls[0][1].reason).toBe('drop')

    const text = dragEvent('drop', { types: ['text/plain'], items: [] } as unknown as DataTransfer)
    t.zoneElement.dispatchEvent(text)
    expect(text.defaultPrevented).toBe(false)
  })

  it('opens the picker on a press, except on a label inside', () => {
    const t = setup()
    const click = vi.spyOn(t.fileInput, 'click').mockImplementation(() => {})
    t.zoneElement.querySelector('span')!.click()
    expect(click).toHaveBeenCalledTimes(1)
    t.zoneElement.querySelector('label')!.click()
    expect(click).toHaveBeenCalledTimes(1)
  })
})

describe('the document', () => {
  it('prevents a file drop outside the Dropzone and leaves one into a textarea', () => {
    const t = setup()
    const outside = document.createElement('div')
    const textarea = document.createElement('textarea')
    document.body.append(outside, textarea)
    const data = transfer([file('a.pdf')])
    const missed = dragEvent('drop', data)
    outside.dispatchEvent(missed)
    expect(missed.defaultPrevented).toBe(true)
    const typed = dragEvent('drop', data)
    textarea.dispatchEvent(typed)
    expect(typed.defaultPrevented).toBe(false)
    expect(t.onValueChange).not.toHaveBeenCalled()
  })

  it('leaves the drop alone with preventDocumentDrop false', () => {
    setup({ preventDocumentDrop: false })
    const missed = dragEvent('drop', transfer([file('a.pdf')]))
    document.body.dispatchEvent(missed)
    expect(missed.defaultPrevented).toBe(false)
  })

  it('marks document dragging from enter until drop, dragend or Escape', () => {
    const t = setup()
    const data = transfer([file('a.pdf')])
    document.body.dispatchEvent(dragEvent('dragenter', data))
    expect(t.flags.documentDragging).toBe(true)
    document.body.dispatchEvent(dragEvent('dragend', data))
    expect(t.flags.documentDragging).toBe(false)
    document.body.dispatchEvent(dragEvent('dragenter', data))
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(t.flags.documentDragging).toBe(false)
  })
})

const fileEntry = (item: File, path: string) => ({
  isFile: true,
  isDirectory: false,
  name: item.name,
  fullPath: path,
  file: (success: (value: File) => void) => success(item),
})

describe('readDataTransferFiles', () => {
  it('returns the files at once without a folder', () => {
    const a = file('a')
    expect(readDataTransferFiles(transfer([a]))).toEqual([a])
  })

  it('reads a folder in batches until none are left, with the paths', async () => {
    const files = Array.from({ length: 250 }, (_, index) => file(`${index}.txt`))
    const nested = file('deep.txt')
    const sub = {
      isFile: false,
      isDirectory: true,
      name: 'sub',
      fullPath: '/docs/sub',
      createReader: () => {
        let done = false
        return {
          readEntries: (success: (entries: unknown[]) => void) => {
            success(done ? [] : [fileEntry(nested, '/docs/sub/deep.txt')])
            done = true
          },
        }
      },
    }
    const children = [...files.map((item) => fileEntry(item, `/docs/${item.name}`)), sub]
    const folder = {
      isFile: false,
      isDirectory: true,
      name: 'docs',
      fullPath: '/docs',
      createReader: () => {
        let offset = 0
        return {
          readEntries: (success: (entries: unknown[]) => void) => {
            const batch = children.slice(offset, offset + 100)
            offset += batch.length
            success(batch)
          },
        }
      },
    }
    const result = await readDataTransferFiles(transfer([file('docs')], { entries: [folder] }))
    expect(result).toHaveLength(251)
    expect(getFileUploadPath(result[0])).toBe('docs/0.txt')
    expect(getFileUploadPath(result[250])).toBe('docs/sub/deep.txt')
  })
})

describe('FileUploadPreviewController', () => {
  it('creates one object URL for an image after mount and revokes it on dispose', () => {
    const create = vi.fn(() => 'blob:1')
    const revoke = vi.fn()
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke })
    const setUrl = vi.fn()
    const image = file('a.png', { type: 'image/png' })
    const preview = new FileUploadPreviewController(() => ({ file: image, setUrl }))
    const anchor = document.createElement('li')
    preview.sync(anchor)
    preview.sync(anchor)
    expect(create).toHaveBeenCalledTimes(1)
    expect(setUrl).toHaveBeenLastCalledWith('blob:1')
    preview.dispose()
    expect(revoke).toHaveBeenCalledWith('blob:1')
  })

  it('creates no URL for a file that is not an image', () => {
    const create = vi.fn(() => 'blob:1')
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: vi.fn() })
    const setUrl = vi.fn()
    const preview = new FileUploadPreviewController(() => ({ file: file('a.pdf'), setUrl }))
    preview.sync(document.createElement('li'))
    expect(create).not.toHaveBeenCalled()
    expect(setUrl).toHaveBeenCalledWith(null)
  })
})

describe('names', () => {
  it('labels the control by the Field label and its own content', () => {
    expect(getFileUploadControlLabelledBy({ control: true, labelId: 'label', id: 'zone' })).toBe(
      'label zone',
    )
    expect(
      getFileUploadControlLabelledBy({ control: true, labelId: undefined, id: 'zone' }),
    ).toBeUndefined()
    expect(
      getFileUploadControlLabelledBy({ control: false, labelId: 'label', id: 'zone' }),
    ).toBeUndefined()
  })

  it('tells a button with its own name', () => {
    expect(isFileUploadButtonNamed({ text: 'Remove' })).toBe(true)
    expect(isFileUploadButtonNamed({ text: '  ' })).toBe(false)
    expect(isFileUploadButtonNamed({ label: 'Remove', text: '' })).toBe(true)
  })

  it('drops aria-disabled="false"', () => {
    expect(omitFalseAriaDisabled({ 'aria-disabled': false, id: 'a' })).toEqual({ id: 'a' })
    expect(omitFalseAriaDisabled({ 'aria-disabled': true })).toEqual({ 'aria-disabled': true })
  })
})
