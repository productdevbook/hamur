import type { PartTree } from '@hamur/ui-core/primitive/index'
import {
  REASONS,
  areFileUploadFilesEqual,
  createChangeEventDetails,
  createFieldFocusTracker,
  formatFileSize,
  getFileUploadItemState,
  getFileUploadModel,
  isFileUploadDirty,
  isFileUploadFilled,
  getFileUploadAnnouncement,
  getFileUploadCandidates,
  getFileUploadCustomErrors,
  getFileUploadDragVerdict,
  getFileUploadRemoveLabel,
  isFileUploadImage,
  removeFileUploadFile,
  removeFileUploadRejection,
  resolveFileUploadAdd,
  setFileUploadPath,
  toNativeEvent,
} from '@hamur/ui-core'
import type {
  ChangeEventDetails,
  FileUploadAddReason,
  FileUploadChangeReason,
  FileUploadDragItem,
  FileUploadDragVerdict,
  FileUploadLabels,
  FileUploadError,
  FileUploadModel,
  FileUploadRejection,
  FileUploadValidateResult,
  Props,
} from '@hamur/ui-core'
import {
  definePrimitive,
  defineOptions,
  fieldControl,
  opt,
  pressable,
  ref,
} from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  FieldState,
  PartContext,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { styleToString } from '@hamur/ui-core/props'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, closest, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import {
  visuallyHidden,
  visuallyHiddenInput,
  visuallyHiddenInputPinned,
} from '@hamur/ui-utils/visuallyHidden'
import { warn } from '@hamur/ui-utils/warn'
import { INTERACTIVE_SELECTOR } from './interactive'
import { FormReset } from './form-reset'
import { writeInputFiles } from './input-files'
import { Timeout } from './popups/timeout'
import { linkFileUpload } from './file-upload-link'
import type { FieldLike } from './primitive/fieldControl'
import { GroupFieldLink } from './primitive/groupField'
import type { GroupFieldInput, GroupFieldKind } from './primitive/groupField'

/**
 * The DOM glue of FileUpload: the one real file input (the picker and the form value, rewritten
 * from the value through `DataTransfer`), opening the picker, drag and drop with folders read in
 * batches, paste inside the Root, the queue of attempts with an asynchronous `validate`, removal
 * with focus moved to the next remove button, the status region, the document's drop guard,
 * object URLs for previews, the form's `reset` and the development warnings. The adapters hold
 * the value, the rejections and the flags and bind these props.
 */

export type FileUploadChangeDetails = ChangeEventDetails<FileUploadChangeReason> & {
  /** The files that joined the value. */
  added: File[]
  /** The files the value no longer holds. */
  removed: File[]
}

export type FileUploadRejectDetails = ChangeEventDetails<FileUploadAddReason>

/** `validate`: `null` accepts the file, a message or messages reject it, also as a Promise. */
export type FileUploadValidate = (
  file: File,
  details: { value: readonly File[] },
) => FileUploadValidateResult | PromiseLike<FileUploadValidateResult>

/** The event details of a value change, with the files added and removed. */
export function createFileUploadChangeDetails(
  reason: FileUploadChangeReason,
  event?: Event,
  files: { added?: File[]; removed?: File[] } = {},
): FileUploadChangeDetails {
  return createChangeEventDetails(reason, event, undefined, {
    added: files.added ?? [],
    removed: files.removed ?? [],
  }) as FileUploadChangeDetails
}

export interface FileUploadActions {
  /** Adds files with the checks of a pick or a drop: a rejected one is reported, not added. */
  add(files: readonly File[]): void
}

export interface FileUploadControllerParams {
  model: FileUploadModel
  /** The uncontrolled starting value, restored by the form's `reset`. */
  defaultValue: readonly File[]
  validate?: FileUploadValidate | undefined
  allowDrop: boolean
  allowPaste: boolean
  preventDocumentDrop: boolean
  /** Asks for another value; the adapter calls `onValueChange` and sets it unless canceled. */
  commit(value: File[], details: FileUploadChangeDetails): void
  /** Sets the rejections the rejected List shows. */
  setRejections(rejections: FileUploadRejection[]): void
  onFileReject?:
    | ((rejections: FileUploadRejection[], details: FileUploadRejectDetails) => void)
    | undefined
  /** Files are over one of the Root's Dropzones (`data-dragging`). */
  setDragging(dragging: boolean): void
  /** Files are dragged anywhere over the document (`data-document-dragging`). */
  setDocumentDragging(dragging: boolean): void
  /** A folder is being read or a `validate` is pending (`data-processing`). */
  setProcessing(processing: boolean): void
  setFieldFocused?: ((focused: boolean) => void) | undefined
}

export interface FileUploadRootPropsOptions {
  validateOnBlur: boolean
  setFieldTouched(touched: boolean): void
  setFieldFocused(focused: boolean): void
  commitValidation(value: unknown): void
}

interface RemoveEntry {
  element: HTMLElement
  rejected: boolean
}

// Word Joiner is invisible and zero-width: appended, it makes the same text a new mutation.
const LIVE_REGION_MARKER = '⁠'

/**
 * Holds the elements and the transient state of a FileUpload: the input and its form, the
 * Dropzones, Triggers and remove buttons, the status region, the attempts waiting for a folder or
 * a `validate`, and the document's drag listeners.
 */
export class FileUploadController {
  private input: HTMLInputElement | null = null
  private readonly formReset = new FormReset((event) => this.handleReset(event))
  private root: HTMLElement | null = null
  private status: HTMLElement | null = null
  private doc: Document | null = null
  private dropzones = new Map<
    FileUploadDropzoneController,
    { element: HTMLElement | null; button: boolean }
  >()
  private triggers = new Set<HTMLElement>()
  private removes = new Set<RemoveEntry>()
  private written: readonly File[] | null = null
  private tasks: (() => void | PromiseLike<void>)[] = []
  private busy = false
  private processing = false
  private docEntered = new Set<EventTarget>()
  private documentDragging = false
  private draggingZones = new Set<FileUploadDropzoneController>()
  private lastAnnouncement = ''
  private assumed: { from: readonly File[]; value: readonly File[] } | null = null
  private assumedTimeout = new Timeout()
  private nameTimeout = new Timeout()
  private disposed = false

  constructor(private getParams: () => FileUploadControllerParams) {}

  // -------------------------------------------------------------------------------------------
  // Elements
  // -------------------------------------------------------------------------------------------

  /** Registers the Root's element, which the document listeners and the paste are tied to. */
  setRootElement(element: HTMLElement | null) {
    this.root = element
    if (element) {
      this.listenToDocument(ownerDocument(element))
    }
  }

  /** Registers the status region, which announcements are written into. */
  setStatusElement(element: HTMLElement | null) {
    this.status = element
  }

  /** Registers a Trigger; returns the cleanup. */
  registerTrigger(element: HTMLElement) {
    this.triggers.add(element)
    return () => {
      this.triggers.delete(element)
    }
  }

  /** Registers an ItemRemove of the value list or of the rejected list; returns the cleanup. */
  registerRemove(element: HTMLElement, rejected: boolean) {
    const entry = { element, rejected }
    this.removes.add(entry)
    return () => {
      this.removes.delete(entry)
    }
  }

  /** @internal Called by a Dropzone controller. */
  setDropzone(zone: FileUploadDropzoneController, element: HTMLElement | null, button: boolean) {
    if (element) {
      this.dropzones.set(zone, { element, button })
    } else {
      this.dropzones.delete(zone)
      this.setZoneDragging(zone, false)
    }
  }

  /**
   * The control Field focuses and the input hands focus to: the first Dropzone that is a button,
   * else the first Trigger.
   */
  getControlElement(): HTMLElement | null {
    const zones = [...this.dropzones.values()]
      .filter((zone) => zone.button && zone.element)
      .map((zone) => zone.element!)
    return firstInDocumentOrder(zones) ?? firstInDocumentOrder([...this.triggers])
  }

  /** Whether `target` is inside one of the Root's Dropzones. */
  isInsideDropzone(target: Element | null) {
    for (const zone of this.dropzones.values()) {
      if (zone.element && contains(zone.element, target)) {
        return true
      }
    }
    return false
  }

  // -------------------------------------------------------------------------------------------
  // The input
  // -------------------------------------------------------------------------------------------

  /**
   * Call after every render with the input: watches its form's `reset` and rewrites its files
   * from the value when they differ.
   */
  syncInput(input: HTMLInputElement | null) {
    // A dispose followed by another commit is a remount (React's StrictMode).
    this.disposed = false
    if (this.root) {
      this.listenToDocument(ownerDocument(this.root))
    }
    this.input = input
    this.formReset.sync(input)
    this.writeInput()
  }

  /** The props of the input: the picker and the form value, out of the tab order. */
  getInputProps(options: {
    id: string | undefined
    name: string | undefined
    form: string | undefined
    directory: boolean
    capture: 'user' | 'environment' | undefined
  }): Props {
    const { model } = this.getParams()
    const { name } = options
    return {
      type: 'file',
      id: options.id,
      name,
      form: options.form,
      accept: model.accept || undefined,
      multiple: model.multiple || undefined,
      capture: options.capture,
      webkitdirectory: options.directory ? '' : undefined,
      required: model.required || undefined,
      disabled: model.disabled || undefined,
      tabIndex: -1,
      'aria-hidden': true,
      style: name ? visuallyHiddenInput : visuallyHiddenInputPinned,
      onFocus: () => {
        this.getControlElement()?.focus()
      },
      onClick: (event: any) => this.handleInputClick(event),
      onChange: (event: any) => this.handleInputChange(toNativeEvent(event)),
    }
  }

  /** The input's `click`: a label's click reaches it, and read-only must not open the picker. */
  handleInputClick(event: { preventDefault(): void }) {
    if (this.getParams().model.readOnly) {
      event.preventDefault()
    }
  }

  /** The input's `change`: the picker's files are one attempt. */
  handleInputChange(event: Event) {
    const target = event.target as HTMLInputElement | null
    const files = Array.from(target?.files ?? [])
    this.written = null
    if (files.length === 0) {
      // A cancel in a browser that empties the list keeps the value.
      this.writeInput()
      return
    }
    this.add(files, REASONS.inputChange, event)
  }

  /** Opens the picker, synchronously so the press's activation reaches it. */
  open() {
    const { model } = this.getParams()
    if (model.locked || !this.input) {
      return
    }
    this.input.click()
  }

  /** Rewrites the input's files from the value through `DataTransfer` when they differ. */
  private writeInput() {
    const input = this.input
    const { value } = this.getParams().model
    if (!input || (this.written !== null && areFileUploadFilesEqual(this.written, value))) {
      return
    }
    if (writeInputFiles(input, value)) {
      this.written = value
    }
  }

  private scheduleInputSync() {
    this.written = null
    queueMicrotask(() => {
      if (!this.disposed) {
        this.writeInput()
      }
    })
  }

  private cancelAttempts() {
    this.tasks = []
    this.busy = false
    this.assumed = null
    this.assumedTimeout.clear()
  }

  private handleReset(event: Event) {
    this.cancelAttempts()
    this.setProcessing(false)
    const { model, defaultValue, commit, setRejections } = this.getParams()
    if (!areFileUploadFilesEqual(model.value, defaultValue)) {
      commit(
        defaultValue.slice(),
        createFileUploadChangeDetails(REASONS.none, event, {
          added: defaultValue.filter((file) => !model.value.includes(file)),
          removed: model.value.filter((file) => !defaultValue.includes(file)),
        }),
      )
    }
    if (model.rejections.length > 0) {
      setRejections([])
    }
    // The reset algorithm empties the input after the `reset` event.
    this.scheduleInputSync()
  }

  // -------------------------------------------------------------------------------------------
  // Attempts
  // -------------------------------------------------------------------------------------------

  /**
   * One attempt of the picker, a drop, a paste or `actionsRef`: the checks, `validate` (queued behind earlier
   * attempts while one is pending), then the change and the rejections together.
   */
  add(files: readonly File[], reason: FileUploadAddReason, event?: Event) {
    if (files.length === 0) {
      return
    }
    this.enqueue(() => this.runAttempt(files, reason, event))
  }

  /** Reads the files of a drop (folders expanded), then adds them as one attempt. */
  addDataTransfer(transfer: DataTransfer, event: Event) {
    const read = readDataTransferFiles(transfer)
    if (Array.isArray(read)) {
      this.add(read, REASONS.drop, event)
      return
    }
    const queue = this.tasks
    this.enqueue(() =>
      read.then(
        (files) => {
          if (queue === this.tasks && files.length) {
            return this.runAttempt(files, REASONS.drop, event)
          }
        },
        () => undefined,
      ),
    )
  }

  private enqueue(task: () => void | PromiseLike<void>) {
    this.tasks.push(task)
    this.drain()
  }

  private drain() {
    while (!this.busy && !this.disposed && this.tasks.length > 0) {
      const queue = this.tasks
      const task = queue.shift()!
      const result = task()
      if (isThenable(result)) {
        this.busy = true
        this.assumedTimeout.clear()
        this.setProcessing(true)
        const done = () => {
          if (queue !== this.tasks) return
          this.busy = false
          if (!this.disposed) {
            this.drain()
          }
        }
        result.then(done, done)
        return
      }
    }
    if (!this.busy) {
      this.setProcessing(false)
      if (this.assumed) {
        // A controlled app that refuses the change renders nothing, so only time ends the wait.
        this.assumedTimeout.start(0, () => {
          this.assumed = null
        })
      }
    }
  }

  private setProcessing(processing: boolean) {
    if (this.processing !== processing) {
      this.processing = processing
      this.getParams().setProcessing(processing)
    }
  }

  /**
   * The value an attempt builds on: the one just committed while the adapter has not rendered it
   * yet (queued attempts run back to back), else the model's.
   */
  private getValue() {
    const { value } = this.getParams().model
    if (this.assumed && this.assumed.from === value) {
      return this.assumed.value
    }
    this.assumed = null
    return value
  }

  private runAttempt(
    files: readonly File[],
    reason: FileUploadAddReason,
    event: Event | undefined,
  ): void | PromiseLike<void> {
    const { model, validate } = this.getParams()
    if (model.locked) {
      return undefined
    }
    const value = this.getValue()
    const candidates = validate ? getFileUploadCandidates(value, files, model) : []
    if (!validate || candidates.length === 0) {
      this.finishAttempt(files, new Map(), reason, event)
      return undefined
    }
    const results = candidates.map((file) => {
      try {
        return validate(file, { value })
      } catch (error) {
        return errorMessage(error)
      }
    })
    if (!results.some(isThenable)) {
      this.finishAttempt(
        files,
        toCustomErrors(candidates, results as FileUploadValidateResult[]),
        reason,
        event,
      )
      return undefined
    }
    const queue = this.tasks
    return Promise.all(
      results.map((result) => Promise.resolve(result).then(undefined, errorMessage)),
    ).then((settled) => {
      if (queue === this.tasks) {
        this.finishAttempt(files, toCustomErrors(candidates, settled), reason, event)
      }
    })
  }

  private finishAttempt(
    files: readonly File[],
    customErrors: Map<File, FileUploadError[]>,
    reason: FileUploadAddReason,
    event: Event | undefined,
  ) {
    const params = this.getParams()
    const { model } = params
    if (model.locked) {
      return
    }
    const value = this.getValue()
    const result = resolveFileUploadAdd(value, files, { ...model, customErrors })
    let committed = false
    if (result.added.length > 0) {
      const details = createFileUploadChangeDetails(reason, event, {
        added: result.added,
        removed: result.removed,
      })
      params.commit(result.value, details)
      committed = !details.isCanceled
      if (committed) {
        this.assumed = { from: model.value, value: result.value }
      }
    }
    if (committed || result.rejected.length > 0) {
      params.setRejections(result.rejected)
    }
    if (result.rejected.length > 0) {
      params.onFileReject?.(result.rejected, createChangeEventDetails(reason, event))
    }
    this.announce(
      getFileUploadAnnouncement({
        added: committed ? result.added : [],
        removed: committed ? result.removed : [],
        rejected: result.rejected,
        labels: model.labels,
        locale: model.locale,
      }),
    )
    this.scheduleInputSync()
  }

  // -------------------------------------------------------------------------------------------
  // Removal
  // -------------------------------------------------------------------------------------------

  /**
   * Removes `file` from the value, or dismisses its rejection, then moves focus from `source` to
   * the next remove button of its list, else the previous one, else the Dropzone or Trigger.
   */
  remove(file: File, rejected: boolean, event?: Event, source?: HTMLElement | null) {
    const params = this.getParams()
    const { model } = params
    if (model.locked) {
      return
    }
    const focusTarget = this.getFocusAfterRemoval(source ?? null, rejected)
    if (rejected) {
      if (!model.rejections.some((rejection) => rejection.file === file)) {
        return
      }
      params.setRejections(removeFileUploadRejection(model.rejections, file))
    } else {
      const next = removeFileUploadFile(model.value, file)
      if (next.length === model.value.length) {
        return
      }
      const details = createFileUploadChangeDetails(REASONS.itemRemovePress, event, {
        removed: [file],
      })
      params.commit(next, details)
      if (details.isCanceled) {
        return
      }
      this.announce(
        getFileUploadAnnouncement({ removed: [file], labels: model.labels, locale: model.locale }),
      )
      this.scheduleInputSync()
    }
    if (source && activeElement(ownerDocument(source)) === source) {
      focusTarget?.focus()
    }
  }

  private getFocusAfterRemoval(source: HTMLElement | null, rejected: boolean) {
    const list = sortByDocumentOrder(
      [...this.removes]
        .filter((entry) => entry.rejected === rejected && entry.element.isConnected)
        .map((entry) => entry.element),
    )
    const index = source ? list.indexOf(source) : -1
    if (index !== -1) {
      const next = list[index + 1] ?? list[index - 1]
      if (next) {
        return next
      }
    }
    return this.getControlElement()
  }

  /** Empties the value and the rejections; focus stays on Clear. */
  clear(event?: Event) {
    const params = this.getParams()
    const { model } = params
    if (model.locked) {
      return
    }
    if (model.value.length > 0) {
      const details = createFileUploadChangeDetails(REASONS.clearPress, event, {
        removed: model.value.slice(),
      })
      params.commit([], details)
      if (details.isCanceled) {
        return
      }
      this.announce(
        getFileUploadAnnouncement({ cleared: true, labels: model.labels, locale: model.locale }),
      )
      this.scheduleInputSync()
    }
    if (model.rejections.length > 0) {
      params.setRejections([])
    }
  }

  // -------------------------------------------------------------------------------------------
  // Status
  // -------------------------------------------------------------------------------------------

  /** Writes `text` into the status region; the same text again is made a new mutation. */
  announce(text: string) {
    const status = this.status
    if (!status || text === '') {
      return
    }
    const next =
      text === this.lastAnnouncement && !status.textContent?.endsWith(LIVE_REGION_MARKER)
        ? `${text}${LIVE_REGION_MARKER}`
        : text
    status.textContent = next
    this.lastAnnouncement = text
  }

  /** The props of the status region: polite, atomic and visually hidden, always mounted. */
  getStatusProps(): Props {
    return {
      role: 'status',
      'aria-live': 'polite',
      'aria-atomic': true,
      style: visuallyHidden,
    }
  }

  // -------------------------------------------------------------------------------------------
  // Root
  // -------------------------------------------------------------------------------------------

  /** The props of the Root: the paste of files and Field's focus and blur. */
  getRootProps(options: FileUploadRootPropsOptions): Props {
    return {
      onPaste: (event: any) => this.handlePaste(toNativeEvent(event) as ClipboardEvent),
      onFocus: () => {
        options.setFieldFocused(true)
      },
      onBlur: (event: any) => {
        if (contains(event.currentTarget, event.relatedTarget)) {
          return
        }
        options.setFieldTouched(true)
        options.setFieldFocused(false)
        if (options.validateOnBlur) {
          options.commitValidation(this.getParams().model.value)
        }
      },
    }
  }

  /** The Root's `paste`: the clipboard's files are one attempt. */
  handlePaste(event: ClipboardEvent) {
    const { model, allowPaste } = this.getParams()
    if (!allowPaste || model.locked || event.defaultPrevented) {
      return
    }
    const files = getClipboardFiles(event.clipboardData)
    if (files.length === 0) {
      return
    }
    if (
      isTextField(getTarget(event) as Element | null) &&
      hasPastedText(event.clipboardData, files)
    ) {
      return
    }
    event.preventDefault()
    this.add(files, REASONS.inputPaste, event)
  }

  // -------------------------------------------------------------------------------------------
  // Drag
  // -------------------------------------------------------------------------------------------

  /** @internal Called by a Dropzone controller when files enter or leave it. */
  setZoneDragging(zone: FileUploadDropzoneController, dragging: boolean) {
    const before = this.draggingZones.size > 0
    if (dragging) {
      this.draggingZones.add(zone)
    } else {
      this.draggingZones.delete(zone)
    }
    const after = this.draggingZones.size > 0
    if (before !== after) {
      this.getParams().setDragging(after)
    }
  }

  /** @internal The verdict of a drag over a Dropzone. */
  getDragVerdict(transfer: DataTransfer | null): FileUploadDragVerdict {
    const { model } = this.getParams()
    return getFileUploadDragVerdict({
      items: getDragItems(transfer),
      accept: model.accept,
      multiple: model.multiple,
      room: model.room,
    })
  }

  /** @internal The texts, for the drag announcements. */
  getLabels() {
    return this.getParams().model.labels
  }

  /** @internal Whether a drop on a Dropzone may add files. */
  canDrop() {
    const { model, allowDrop } = this.getParams()
    return allowDrop && !model.locked
  }

  private listenToDocument(doc: Document) {
    if (this.doc === doc) {
      return
    }
    this.unlistenToDocument()
    this.doc = doc
    doc.addEventListener('dragenter', this.handleDocumentDragEnter)
    doc.addEventListener('dragleave', this.handleDocumentDragLeave)
    doc.addEventListener('dragover', this.handleDocumentDragOver)
    doc.addEventListener('drop', this.handleDocumentDrop)
    doc.addEventListener('dragend', this.endDocumentDrag)
    doc.addEventListener('keydown', this.handleDocumentKeyDown)
  }

  private unlistenToDocument() {
    const doc = this.doc
    if (!doc) {
      return
    }
    doc.removeEventListener('dragenter', this.handleDocumentDragEnter)
    doc.removeEventListener('dragleave', this.handleDocumentDragLeave)
    doc.removeEventListener('dragover', this.handleDocumentDragOver)
    doc.removeEventListener('drop', this.handleDocumentDrop)
    doc.removeEventListener('dragend', this.endDocumentDrag)
    doc.removeEventListener('keydown', this.handleDocumentKeyDown)
    this.doc = null
  }

  private setDocumentDragging(dragging: boolean) {
    if (this.documentDragging !== dragging) {
      this.documentDragging = dragging
      this.getParams().setDocumentDragging(dragging)
    }
  }

  private handleDocumentDragEnter = (event: DragEvent) => {
    if (!hasFiles(event.dataTransfer) || this.getParams().model.disabled) {
      return
    }
    const target = getTarget(event)
    if (target) {
      this.docEntered.add(target)
    }
    this.setDocumentDragging(true)
  }

  private handleDocumentDragLeave = (event: DragEvent) => {
    const target = getTarget(event)
    if (target) {
      this.docEntered.delete(target)
    }
    for (const entered of this.docEntered) {
      if (!(entered as Node).isConnected) {
        this.docEntered.delete(entered)
      }
    }
    if (this.docEntered.size === 0) {
      this.setDocumentDragging(false)
    }
  }

  private shouldPreventDocumentDrop(event: DragEvent) {
    const { model, preventDocumentDrop } = this.getParams()
    if (!preventDocumentDrop || model.disabled || event.defaultPrevented) {
      return false
    }
    if (!hasFiles(event.dataTransfer)) {
      return false
    }
    const target = getTarget(event) as Element | null
    return !this.isInsideDropzone(target) && !isEditable(target)
  }

  private handleDocumentDragOver = (event: DragEvent) => {
    if (this.shouldPreventDocumentDrop(event)) {
      event.preventDefault()
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = 'none'
      }
    }
  }

  private handleDocumentDrop = (event: DragEvent) => {
    if (this.shouldPreventDocumentDrop(event)) {
      event.preventDefault()
    }
    this.endDocumentDrag()
  }

  private handleDocumentKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      this.endDocumentDrag()
    }
  }

  private endDocumentDrag = () => {
    this.docEntered.clear()
    this.setDocumentDragging(false)
    for (const zone of this.dropzones.keys()) {
      zone.endDrag()
    }
  }

  // -------------------------------------------------------------------------------------------
  // Warnings
  // -------------------------------------------------------------------------------------------

  /**
   * Call after every commit. Warns once (development only), after a tick so a Field label that
   * registers late counts, when the Dropzone or Trigger has no accessible name.
   */
  checkName() {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    this.nameTimeout.start(0, () => {
      const control = this.getControlElement()
      if (control && !hasAccessibleName(control)) {
        warn(NAME_WARNING)
      }
    })
  }

  dispose() {
    this.disposed = true
    this.cancelAttempts()
    this.nameTimeout.clear()
    this.unlistenToDocument()
    this.formReset.dispose()
  }
}

export interface FileUploadDropzoneControllerParams {
  root: FileUploadController
  /** Whether the Dropzone is a button that opens the picker. */
  button: boolean
  /** Sets the Dropzone's own `data-dragging` and the verdict. */
  setDragState(dragging: boolean, verdict: FileUploadDragVerdict | null): void
}

/**
 * The drop target of a FileUpload: the set of entered elements (so moving between its children
 * keeps `data-dragging`), `dropEffect`, the verdict, the drop, and a press that opens the picker
 * unless it lands on a label or another control inside.
 */
export class FileUploadDropzoneController {
  private element: HTMLElement | null = null
  private entered = new Set<EventTarget>()
  private verdict: FileUploadDragVerdict | null = null

  constructor(private getParams: () => FileUploadDropzoneControllerParams) {}

  setElement(element: HTMLElement | null) {
    const { root, button } = this.getParams()
    this.element = element
    root.setDropzone(this, element, button)
  }

  /** Call after every render: the Dropzone may stop or start being a button. */
  sync() {
    const { root, button } = this.getParams()
    if (this.element) {
      root.setDropzone(this, this.element, button)
    }
  }

  endDrag() {
    if (this.entered.size === 0 && this.verdict === null) {
      return
    }
    this.entered.clear()
    this.verdict = null
    const { root, setDragState } = this.getParams()
    setDragState(false, null)
    root.setZoneDragging(this, false)
  }

  dispose() {
    this.endDrag()
    this.getParams().root.setDropzone(this, null, false)
  }

  /** The drag and drop handlers and the press that opens the picker. */
  getProps(): Props {
    return {
      onClick: (event: any) => this.handleClick(toNativeEvent(event) as MouseEvent),
      onDragEnter: (event: any) => this.handleDragEnter(toNativeEvent(event) as DragEvent),
      onDragOver: (event: any) => this.handleDragOver(toNativeEvent(event) as DragEvent),
      onDragLeave: (event: any) => this.handleDragLeave(toNativeEvent(event) as DragEvent),
      onDrop: (event: any) => this.handleDrop(toNativeEvent(event) as DragEvent),
    }
  }

  handleClick(event: MouseEvent) {
    const { root, button } = this.getParams()
    const element = this.element
    if (!button || !element || event.defaultPrevented) {
      return
    }
    const target = getTarget(event) as Element | null
    const interactive = closest(target, INTERACTIVE_SELECTOR)
    if (interactive && interactive !== element && contains(element, interactive)) {
      return
    }
    root.open()
  }

  handleDragEnter(event: DragEvent) {
    if (!hasFiles(event.dataTransfer)) {
      return
    }
    const { root } = this.getParams()
    event.preventDefault()
    this.setDropEffect(event)
    if (!root.canDrop()) {
      return
    }
    const target = getTarget(event)
    const first = this.entered.size === 0
    if (target) {
      this.entered.add(target)
    }
    const verdict = root.getDragVerdict(event.dataTransfer)
    if (first || verdict !== this.verdict) {
      this.start(verdict, first)
    }
  }

  handleDragOver(event: DragEvent) {
    if (!hasFiles(event.dataTransfer)) {
      return
    }
    const { root } = this.getParams()
    event.preventDefault()
    this.setDropEffect(event)
    if (!root.canDrop()) {
      return
    }
    if (this.entered.size === 0) {
      const target = getTarget(event)
      if (target) {
        this.entered.add(target)
      }
      this.start(root.getDragVerdict(event.dataTransfer), true)
    }
  }

  handleDragLeave(event: DragEvent) {
    const target = getTarget(event)
    if (target) {
      this.entered.delete(target)
    }
    for (const entered of this.entered) {
      if (!(entered as Node).isConnected || !contains(this.element, entered as Element)) {
        this.entered.delete(entered)
      }
    }
    if (this.entered.size === 0 && this.verdict !== null) {
      const { root } = this.getParams()
      this.endDrag()
      root.announce(root.getLabels().dragLeave)
    }
  }

  handleDrop(event: DragEvent) {
    const transfer = event.dataTransfer
    if (!hasFiles(transfer)) {
      return
    }
    event.preventDefault()
    this.endDrag()
    const { root } = this.getParams()
    if (!transfer || !root.canDrop()) {
      return
    }
    root.addDataTransfer(transfer, event)
  }

  private start(verdict: FileUploadDragVerdict, first: boolean) {
    const { root, setDragState } = this.getParams()
    this.verdict = verdict
    setDragState(true, verdict)
    if (first) {
      root.setZoneDragging(this, true)
      root.announce(root.getLabels().dragEnter)
    }
  }

  private setDropEffect(event: DragEvent) {
    const { root } = this.getParams()
    if (!event.dataTransfer) {
      return
    }
    const blocked = !root.canDrop() || root.getDragVerdict(event.dataTransfer) === 'reject'
    try {
      event.dataTransfer.dropEffect = blocked ? 'none' : 'copy'
    } catch {
      // A frozen test double; the drop still works.
    }
  }
}

export interface FileUploadControlAria {
  /** Whether this part is the control Field labels and describes. */
  control: boolean
  /** The Field label's id. */
  labelId: string | undefined
  /** The part's own id, read after the label so its content completes the name. */
  id: string | undefined
}

/**
 * The `aria-labelledby` of the Dropzone or Trigger that is the control: the Field label, then
 * its own content. Nothing without a Field label, so the content names it alone.
 */
export function getFileUploadControlLabelledBy(options: FileUploadControlAria) {
  return options.control && options.labelId && options.id
    ? `${options.labelId} ${options.id}`
    : undefined
}

/**
 * Whether an ItemRemove or Clear has a name of its own: `aria-label`, `aria-labelledby`, or
 * content whose text is not blank. `text` is the rendered `textContent`, or on the server the text
 * the adapter can read from the children.
 */
export function isFileUploadButtonNamed(options: {
  label?: unknown
  labelledBy?: unknown
  text: string | null | undefined
}): boolean {
  return options.label != null || options.labelledBy != null || (options.text ?? '').trim() !== ''
}

/** The props of an ItemRemove: its name unless it has one, the press, `aria-describedby`. */
export function getFileUploadItemRemove(options: {
  model: FileUploadModel
  controller: FileUploadController
  file: File
  rejected: boolean
  named: boolean
  /** The id of the item's ItemError, which describes the button of a rejection. */
  errorId: string | undefined
}): { disabled: boolean; props: Props } {
  const { model, controller, file, rejected } = options
  return {
    disabled: model.disabled,
    props: {
      'aria-label': options.named ? undefined : getFileUploadRemoveLabel(model, file, rejected),
      'aria-describedby': options.errorId,
      onClick(event: any) {
        controller.remove(file, rejected, toNativeEvent(event), event.currentTarget)
      },
    },
  }
}

/**
 * The props of Clear and whether it is disabled: no files and no rejections, or the FileUpload
 * disabled or read-only. Its name is `labels.clear` unless `named`.
 */
export function getFileUploadClear(options: {
  model: FileUploadModel
  controller: FileUploadController
  named: boolean
}): { disabled: boolean; props: Props } {
  const { model, controller } = options
  const disabled = model.locked || (model.value.length === 0 && model.rejections.length === 0)
  return {
    disabled,
    props: {
      'aria-label': options.named ? undefined : model.labels.clear,
      onClick(event: any) {
        if (!disabled) {
          controller.clear(toNativeEvent(event))
        }
      },
    },
  }
}

/**
 * The object URL of an ItemPreview's image: created after mount for an `image/*` file, revoked
 * when the file changes and on dispose.
 */
export class FileUploadPreviewController {
  private file: File | null = null
  private url: string | null = null
  private view: (Window & typeof globalThis) | null = null
  private pendingRevoke = false
  private anchor: Element | null = null

  constructor(private getParams: () => { file: File; setUrl(url: string | null): void }) {}

  /**
   * Call after every commit with an element of the item, for its window. Creates the URL once
   * per file and revokes the previous one.
   */
  sync(element: Element | null) {
    const { file, setUrl } = this.getParams()
    this.anchor = element
    if (file === this.file) {
      this.pendingRevoke = false
      return
    }
    this.revoke()
    const view = element ? (ownerWindow(element) as Window & typeof globalThis) : null
    if (!view) {
      return
    }
    this.file = file
    if (!isFileUploadImage(file) || typeof view.URL?.createObjectURL !== 'function') {
      setUrl(null)
      return
    }
    this.view = view
    this.url = view.URL.createObjectURL(file)
    setUrl(this.url)
  }

  /**
   * Revokes the URL. While the item is still in the document and bound the part may be mounted
   * again at once (React's StrictMode), so the revoke waits a microtask and a `sync` with the same
   * file keeps the URL; once the item is gone or unbound (`detach`) it is revoked at once.
   */
  dispose() {
    if (this.anchor?.isConnected) {
      this.pendingRevoke = true
      queueMicrotask(() => {
        if (this.pendingRevoke) {
          this.pendingRevoke = false
          this.revoke()
        }
      })
      return
    }
    this.pendingRevoke = false
    this.revoke()
  }

  /**
   * The item's element unbound: the item is going (a renderer may clean up before its DOM
   * leaves), so a dispose revokes at once, and one that waits revokes now.
   */
  detach() {
    this.anchor = null
    if (this.pendingRevoke) {
      this.pendingRevoke = false
      this.revoke()
    }
  }

  private revoke() {
    if (this.url !== null) {
      this.view?.URL.revokeObjectURL(this.url)
      this.url = null
    }
    this.file = null
  }
}

/**
 * Drops `aria-disabled="false"`, which the button helpers set on a button that can be focusable
 * while disabled: the parts carry `aria-disabled` only while they are.
 */
export function omitFalseAriaDisabled(props: Props): Props {
  if (props['aria-disabled'] === false) {
    const { 'aria-disabled': omitted, ...rest } = props
    return rest
  }
  return props
}

const NAME_WARNING =
  'Base UI: FileUpload: the Dropzone or Trigger has no accessible name, so screen readers ' +
  'announce a button without saying what it does. Give it text ("Drag files here or browse"), ' +
  'wrap the FileUpload in a Field with a Field.Label, or pass `aria-label`.'

const LIMIT_WARNING =
  'Base UI: FileUpload: the controlled `value` holds more files than `maxFiles` (or more than ' +
  'one without `multiple`), so it is shown and submitted as given while new files are ' +
  'rejected. Keep the value within the limit in `onValueChange`.'

const TRIGGER_WARNING =
  'Base UI: FileUpload: a Dropzone with `openOnPress` contains a Trigger, so the Dropzone stops ' +
  'being a button to avoid a button inside a button and `openOnPress` is ignored. Remove ' +
  '`openOnPress`, or move the Trigger outside the Dropzone.'

/** Warns (development only) when a controlled value is over the limit. */
export function checkFileUploadProps(model: FileUploadModel) {
  if (process.env.NODE_ENV === 'production') {
    return
  }
  if (model.overLimit) {
    warn(LIMIT_WARNING)
  }
}

/** Warns (development only) when a Dropzone given `openOnPress` explicitly contains a Trigger. */
export function checkFileUploadDropzone(options: {
  openOnPressGiven: boolean
  hasTrigger: boolean
}) {
  if (process.env.NODE_ENV === 'production') {
    return
  }
  if (options.openOnPressGiven && options.hasTrigger) {
    warn(TRIGGER_WARNING)
  }
}

// ---------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------

function isThenable(value: unknown): value is PromiseLike<any> {
  return (
    value != null &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof (value as PromiseLike<any>).then === 'function'
  )
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function toCustomErrors(files: readonly File[], results: readonly FileUploadValidateResult[]) {
  const errors = new Map<File, FileUploadError[]>()
  files.forEach((file, index) => {
    const custom = getFileUploadCustomErrors(results[index])
    if (custom.length > 0) {
      errors.set(file, custom)
    }
  })
  return errors
}

function sortByDocumentOrder(elements: HTMLElement[]) {
  return elements.sort((a, b) =>
    a === b ? 0 : a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  )
}

function firstInDocumentOrder(elements: HTMLElement[]) {
  return sortByDocumentOrder(elements.filter((element) => element.isConnected))[0] ?? null
}

function hasAccessibleName(element: HTMLElement) {
  return (
    element.hasAttribute('aria-label') ||
    element.hasAttribute('aria-labelledby') ||
    (element.textContent ?? '').trim() !== ''
  )
}

/** Whether a drag carries files (`types` includes `Files`). */
export function hasFiles(transfer: DataTransfer | null | undefined) {
  const types = transfer?.types
  if (!types) {
    return false
  }
  for (let index = 0; index < types.length; index += 1) {
    if (types[index] === 'Files') {
      return true
    }
  }
  return false
}

function getDragItems(transfer: DataTransfer | null): FileUploadDragItem[] {
  const items = transfer?.items
  if (!items) {
    return []
  }
  const result: FileUploadDragItem[] = []
  for (let index = 0; index < items.length; index += 1) {
    const item = items[index]
    result.push({ kind: item.kind, type: item.type })
  }
  return result
}

function isEditable(target: Element | null) {
  if (!target) {
    return false
  }
  if ((target as HTMLElement).isContentEditable) {
    return true
  }
  return (
    closest(target, 'input,textarea,select,[contenteditable=""],[contenteditable="true"]') != null
  )
}

const TEXT_INPUT_TYPES = new Set([
  '',
  'text',
  'search',
  'url',
  'tel',
  'email',
  'password',
  'number',
])

function isTextField(target: Element | null) {
  if (!target) {
    return false
  }
  if ((target as HTMLElement).isContentEditable) {
    return true
  }
  const tag = target.localName
  if (tag !== 'textarea' && tag !== 'input') {
    return false
  }
  const field = target as HTMLInputElement | HTMLTextAreaElement
  if (field.readOnly || field.disabled) {
    return false
  }
  return (
    tag === 'textarea' || TEXT_INPUT_TYPES.has((target.getAttribute('type') ?? '').toLowerCase())
  )
}

const LOCATION_PATTERN = /^(?:https?|file|blob|data):\S+$/i

/**
 * Whether the clipboard's `text/plain` is text of its own rather than a label of the pasted files:
 * a file manager's copy can carry the files' names or paths, and a copied image its address.
 */
function hasPastedText(data: DataTransfer | null, files: readonly File[]) {
  const text = data?.getData('text/plain') ?? ''
  const lines = text
    .split(/\r\n|\r|\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '')
  if (lines.length === 0) {
    return false
  }
  const names = files.map((file) => file.name).filter((name) => name !== '')
  return lines.some(
    (line) =>
      !LOCATION_PATTERN.test(line) &&
      !names.some(
        (name) => line === name || line.endsWith(`/${name}`) || line.endsWith(`\\${name}`),
      ),
  )
}

function getClipboardFiles(data: DataTransfer | null) {
  if (!data) {
    return []
  }
  const files: File[] = []
  const items = data.items
  if (items && items.length > 0) {
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index]
      if (item.kind === 'file') {
        const file = item.getAsFile()
        if (file) {
          files.push(file)
        }
      }
    }
    return files
  }
  return Array.from(data.files ?? [])
}

interface EntryLike {
  isFile: boolean
  isDirectory: boolean
  name: string
  fullPath: string
  file?(success: (file: File) => void, failure?: (error: unknown) => void): void
  createReader?(): {
    readEntries(success: (entries: EntryLike[]) => void, failure?: (error: unknown) => void): void
  }
}

/**
 * The files of a drop. Without folders they are returned at once; with a folder the entries are
 * taken synchronously (the list is emptied after the event) and read in batches until none are
 * left, each file of a folder keeping its path.
 */
export function readDataTransferFiles(transfer: DataTransfer): File[] | Promise<File[]> {
  const items = transfer.items
  const entries: (EntryLike | File)[] = []
  let folder = false
  if (items && items.length > 0) {
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index]
      if (item.kind !== 'file') {
        continue
      }
      const entry = (
        item as DataTransferItem & {
          webkitGetAsEntry?: () => EntryLike | null
        }
      ).webkitGetAsEntry?.()
      if (entry?.isDirectory) {
        folder = true
        entries.push(entry)
        continue
      }
      const file = item.getAsFile()
      if (file) {
        entries.push(file)
      }
    }
  }
  if (!folder) {
    const files = entries.filter((entry): entry is File => !isEntry(entry))
    return files.length > 0 ? files : Array.from(transfer.files ?? [])
  }
  return (async () => {
    const files: File[] = []
    for (const entry of entries) {
      if (isEntry(entry)) {
        await readEntry(entry, files)
      } else {
        files.push(entry)
      }
    }
    return files
  })()
}

function isEntry(value: EntryLike | File): value is EntryLike {
  return typeof (value as EntryLike).isDirectory === 'boolean'
}

async function readEntry(entry: EntryLike, files: File[]): Promise<void> {
  if (entry.isFile && entry.file) {
    const file = await new Promise<File>((resolve, reject) => entry.file!(resolve, reject))
    setFileUploadPath(file, entry.fullPath.replace(/^\//, ''))
    files.push(file)
    return
  }
  if (!entry.isDirectory || !entry.createReader) {
    return
  }
  const reader = entry.createReader()
  for (;;) {
    // `readEntries` returns at most a batch (100 in Chrome) per call.
    // eslint-disable-next-line no-await-in-loop
    const batch = await new Promise<EntryLike[]>((resolve, reject) =>
      reader.readEntries(resolve, reject),
    )
    if (batch.length === 0) {
      return
    }
    for (const child of batch) {
      // eslint-disable-next-line no-await-in-loop
      await readEntry(child, files)
    }
  }
}

// ---------------------------------------------------------------------------------------------
// The primitive
// ---------------------------------------------------------------------------------------------

const NO_FILES: readonly File[] = []
const NO_REJECTIONS: readonly FileUploadRejection[] = []
const fileUploadOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.value<
    readonly File[],
    FileUploadChangeReason,
    { added: File[]; removed: File[] }
  >({
    controlled: true,
    default: NO_FILES,
    reasons: [
      REASONS.inputChange,
      REASONS.drop,
      REASONS.inputPaste,
      REASONS.itemRemovePress,
      REASONS.clearPress,
      REASONS.imperativeAction,
      REASONS.none,
    ],
  }),
  onFileReject:
    /* @__PURE__ */ opt.callback<
      (rejections: FileUploadRejection[], details: FileUploadRejectDetails) => void
    >(),
  accept: /* @__PURE__ */ opt.string(),
  multiple: /* @__PURE__ */ opt.boolean({ default: false }),
  maxFiles: /* @__PURE__ */ opt.number(),
  maxSize: /* @__PURE__ */ opt.number(),
  minSize: /* @__PURE__ */ opt.number({ default: 0 }),
  validate: /* @__PURE__ */ opt.callback<FileUploadValidate>(),
  directory: /* @__PURE__ */ opt.boolean({ default: false }),
  capture: /* @__PURE__ */ opt.value<'user' | 'environment' | undefined>(),
  allowDrop: /* @__PURE__ */ opt.boolean({ default: true }),
  allowPaste: /* @__PURE__ */ opt.boolean({ default: true }),
  preventDocumentDrop: /* @__PURE__ */ opt.boolean({ default: true }),
  disabled: /* @__PURE__ */ opt.boolean({ default: false }),
  readOnly: /* @__PURE__ */ opt.boolean({ default: false }),
  required: /* @__PURE__ */ opt.boolean({ default: false }),
  labels: /* @__PURE__ */ opt.value<Partial<FileUploadLabels> | undefined>(),
  locale: /* @__PURE__ */ opt.value<Intl.LocalesArgument | undefined>(),
  name: /* @__PURE__ */ opt.string(),
  form: /* @__PURE__ */ opt.string(),
  actionsRef: /* @__PURE__ */ opt.value<{ current: FileUploadActions | null } | undefined>({
    doc: 'A ref to imperative actions: `add(files)`.',
  }),
  /** The file input's id, which a Field label names. */
  id: /* @__PURE__ */ opt.string(),
  /** The locale sizes and counts are formatted with: `locale`, or a fixed one while hydrating. */
  formatLocale: /* @__PURE__ */ opt.value<Intl.LocalesArgument | undefined>({ internal: true }),
})

export type FileUploadOptions = ResolvedOptions<typeof fileUploadOptions> & {
  readonly defaultValue?: readonly File[] | undefined
}

/** A Dropzone's drag: whether files are over it and what a drop would do. */
export interface FileUploadDrag {
  readonly dragging: boolean
  readonly verdict: FileUploadDragVerdict | null
}

/** An Item's preview: the object URL of its image and whether it loaded. */
export interface FileUploadPreview {
  readonly url: string
  readonly status: 'loading' | 'loaded' | 'error'
}

/** The state as the attributes read it. */
export interface FileUploadView {
  readonly value: readonly File[]
  readonly rejections: readonly FileUploadRejection[]
  readonly dragging: boolean
  readonly documentDragging: boolean
  readonly processing: boolean
  /** By Dropzone key: its drag. */
  readonly drags: Readonly<Record<string, FileUploadDrag>>
  /** By Dropzone key: the Triggers bound inside it. */
  readonly triggers: Readonly<Record<string, number>>
  /** The keys of the bound Dropzones that are buttons. */
  readonly buttons: Readonly<Record<string, true>>
  /** By Item key: the id of its ItemError. */
  readonly errorIds: Readonly<Record<string, string>>
  /** By Item key: its preview. */
  readonly previews: Readonly<Record<string, FileUploadPreview>>
  /** The Field label's id, which names the control. */
  readonly labelId: string | undefined
  readonly field: FieldState
  readonly box: { model?: { inputs: unknown[]; model: FileUploadModel } }
}

/** The Item a part is placed in: its key, its file and its list, the `item` prop of the part. */
export interface FileUploadPartItem {
  readonly key: string
  readonly file: File
  readonly rejected: boolean
}

const isDisabled = (state: FileUploadView, options: FileUploadOptions) =>
  Boolean(state.field.disabled || options.disabled)
const isLocked = (state: FileUploadView, options: FileUploadOptions) =>
  isDisabled(state, options) || options.readOnly
/** Read-only buttons stay focusable, so their name and state stay reachable. */
const focusableLocked = (state: FileUploadView, options: FileUploadOptions) =>
  options.readOnly && !isDisabled(state, options)

/** The model of the files and the rules, kept while its inputs are the same. */
export function fileUploadModel(state: FileUploadView, options: FileUploadOptions) {
  const inputs = [
    state.value,
    state.rejections,
    options.accept,
    options.multiple,
    options.maxFiles,
    options.maxSize,
    options.minSize,
    isDisabled(state, options),
    options.readOnly,
    options.required,
    options.labels,
    options.formatLocale,
  ]
  const kept = state.box.model
  if (kept && kept.inputs.every((input, index) => Object.is(input, inputs[index]))) {
    return kept.model
  }
  const model = getFileUploadModel({
    value: state.value,
    rejections: state.rejections,
    accept: options.accept,
    multiple: options.multiple,
    maxFiles: options.maxFiles,
    maxSize: options.maxSize,
    minSize: options.minSize,
    disabled: inputs[7] as boolean,
    readOnly: options.readOnly,
    required: options.required,
    labels: options.labels,
    locale: options.formatLocale,
  })
  state.box.model = { inputs, model }
  return model
}

/** The files a List shows: the value, or with `rejected` the last attempt's rejections. */
export const getFileUploadListFiles = (state: FileUploadView, rejected: boolean) =>
  rejected ? state.rejections.map((rejection) => rejection.file) : state.value

/** The state of an Item, which its parts' content reads (ItemError's errors). */
export const getFileUploadPartItemState = (
  state: FileUploadView,
  options: FileUploadOptions,
  item: FileUploadPartItem,
) => getFileUploadItemState(fileUploadModel(state, options), item.file, item.rejected)

/** The size an ItemSize shows, formatted with the Root's locale. */
export const getFileUploadItemSize = (options: FileUploadOptions, file: File) =>
  formatFileSize(file.size, options.formatLocale)

const FILE_UPLOAD_FIELD: GroupFieldKind = {
  value: (instance) => (instance.state as unknown as FileUploadView).value,
  registration: (instance, _, disabled) => ({
    enabled: !disabled,
    name: (instance.options as FileUploadOptions).name,
  }),
  formValue: (value) => value,
  filled: (value) => isFileUploadFilled(value as readonly File[]),
  dirty: (value, initial) => isFileUploadDirty(value as readonly File[], initial),
  fillsOnMount: true,
  clearsControlId: false,
  errorsName: (instance, field) => field.name ?? (instance.options as FileUploadOptions).name,
  control: (instance) => (instance.api as unknown as FileUploadApi).controller.getControlElement(),
}

/**
 * A FileUpload's side of its Field (`GroupFieldLink`): the Root registers the value under the file
 * input's id (the id the renderer gives `write` and `sync`), the control being the Dropzone or the
 * Trigger, which the Field label names. Each render also keeps the label's id in the state.
 */
export class FileUploadFieldLink extends GroupFieldLink {
  constructor(instance: AnyInstance) {
    super(instance, FILE_UPLOAD_FIELD)
  }

  override write(input: GroupFieldInput) {
    ;(this.instance.api as unknown as FileUploadApi).setLabelId(input.labelable.labelId)
    super.write(input)
  }
}

export interface FileUploadApi {
  readonly controller: FileUploadController
  setLabelId(id: string | undefined): void
  /**
   * An ItemPreview of the Item `item` wants its image: makes the object URL once the Item's
   * element is bound, and revokes it on the cleanup. The renderer calls it from the ItemPreview
   * component (which renders nothing until the URL exists) after each commit with a new file.
   */
  attachPreview(item: FileUploadPartItem): () => void
  attachRoot(element: HTMLElement, part: PartContext): () => void
  attachInput(element: HTMLInputElement): () => void
  attachStatus(element: HTMLElement): () => void
  attachDropzone(element: HTMLElement, part: PartContext): () => void
  attachTrigger(element: HTMLElement, part: PartContext): () => void
  attachItem(element: HTMLElement, part: PartContext): () => void
  attachError(element: HTMLElement, part: PartContext): () => void
  attachRemove(element: HTMLElement, part: PartContext): () => void
  setPreviewStatus(key: string, status: FileUploadPreview['status']): void
  /** Focus entered the Root. */
  focus(): void
  /** Focus left an element of the Root. */
  blur(event: FocusEvent, root: Element): void
  /** The Field's setters and validation (`fieldControl`'s api). */
  fieldScope(): unknown
}

type Writer = {
  readonly state: unknown
  readonly options: unknown
  readonly instance: AnyInstance
  change(key: string, value: unknown, init: object): unknown
  set(key: string, value: unknown): void
  own(cleanup: () => void): void
}

type Records = 'drags' | 'triggers' | 'buttons' | 'errorIds' | 'previews'

const zones = new WeakMap<Element, FileUploadDropzoneController>()

function createApi(context: Writer): Omit<FileUploadApi, 'fieldScope'> {
  const { instance } = context
  const view = () => context.state as FileUploadView
  const options = () => context.options as FileUploadOptions
  const field = () =>
    (instance.api as unknown as FileUploadApi).fieldScope() as FieldLike | undefined
  const update = <K extends Records>(
    key: K,
    entry: string,
    value: FileUploadView[K][string] | undefined,
  ) => {
    const record = view()[key] as Readonly<Record<string, unknown>>
    if (Object.is(record[entry], value)) return
    const next = { ...record }
    if (value === undefined) delete next[entry]
    else next[entry] = value
    context.set(key, next)
  }
  const controller = new FileUploadController(() => {
    const current = options()
    return {
      model: fileUploadModel(view(), current),
      defaultValue: current.defaultValue ?? NO_FILES,
      validate: current.validate,
      allowDrop: current.allowDrop,
      allowPaste: current.allowPaste,
      preventDocumentDrop: current.preventDocumentDrop,
      commit: (next, details) =>
        context.change('value', next, {
          reason: details.reason,
          event: details.event,
          shared: details,
        }),
      setRejections: (rejections) => context.set('rejections', rejections),
      onFileReject: current.onFileReject,
      setDragging: (dragging) => context.set('dragging', dragging),
      setDocumentDragging: (dragging) => context.set('documentDragging', dragging),
      setProcessing: (processing) => context.set('processing', processing),
    }
  })
  let focus: [unknown, (focused: boolean) => void] | undefined
  const track = (focused: boolean) => {
    const scope = field()
    if (!scope) return
    if (focus?.[0] !== scope.focusOwnerRef) {
      focus = [
        scope.focusOwnerRef,
        createFieldFocusTracker(
          () => isDisabled(view(), options()),
          scope.focusOwnerRef as never,
          (next) => field()?.setFocused(next),
        ),
      ]
    }
    focus[1](focused)
  }
  const actions: FileUploadActions = {
    add: (files) => controller.add([...files], REASONS.imperativeAction),
  }
  let input: HTMLInputElement | null = null
  const items = new Map<string, Element>()
  const previewers = new Map<
    string,
    [FileUploadPreviewController, { file: File; attached: number }]
  >()
  return {
    controller,
    setLabelId: (id) => context.set('labelId', id),
    attachPreview(item) {
      const { key } = item
      let entry = previewers.get(key)
      if (!entry) {
        const params = { file: item.file, attached: 0 }
        const preview = new FileUploadPreviewController(() => ({
          file: params.file,
          setUrl: (url) =>
            update('previews', key, url === null ? undefined : { url, status: 'loading' }),
        }))
        entry = [preview, params]
        previewers.set(key, entry)
      }
      const [preview, params] = entry
      params.file = item.file
      params.attached += 1
      preview.sync(items.get(key) ?? null)
      return () => {
        params.attached -= 1
        preview.dispose()
        // A part bound again in the same task (StrictMode) keeps its preview.
        queueMicrotask(() => {
          if (previewers.get(key) === entry && !items.has(key)) {
            previewers.delete(key)
            update('previews', key, undefined)
          }
        })
      }
    },
    setPreviewStatus(key, status) {
      const preview = view().previews[key]
      if (preview && preview.status !== status) update('previews', key, { ...preview, status })
    },
    attachRoot(element, part) {
      controller.setRootElement(element)
      const unlink = linkFileUpload({
        element,
        files: () => view().value,
        pending: () => view().processing,
        write(files, event) {
          const current = view().value
          context.change('value', files.slice(), {
            reason: REASONS.none,
            event,
            shared: createFileUploadChangeDetails(REASONS.none, event, {
              added: files.filter((file) => !current.includes(file)),
              removed: current.filter((file) => !files.includes(file)),
            }),
          })
        },
        watch: (fn) =>
          instance.watch((tracker) => {
            const state = instance.view(tracker).state as unknown as FileUploadView
            void state.value
            void state.processing
            fn()
          }),
      })
      let disabled = isDisabled(view(), options())
      const sync = () => {
        checkFileUploadProps(fileUploadModel(view(), options()))
        controller.checkName()
        const next = isDisabled(view(), options())
        if (next !== disabled) {
          disabled = next
          track(false)
        }
      }
      sync()
      const stop = part.watchProps?.(sync)
      let { actionsRef } = options()
      if (actionsRef) actionsRef.current = actions
      const stopRef = instance.watch((tracker) => {
        const next = (instance.view(tracker).options as FileUploadOptions).actionsRef
        if (next === actionsRef) return
        if (actionsRef) actionsRef.current = null
        actionsRef = next
        if (actionsRef) actionsRef.current = actions
      })
      // A Root bound again (StrictMode) takes up its input again, which revives the controller.
      if (input) controller.syncInput(input)
      return () => {
        unlink()
        stop?.()
        stopRef()
        if (actionsRef) actionsRef.current = null
        controller.setRootElement(null)
        // The instance is destroyed later than its Root unmounts: the document stops being
        // guarded with the Root.
        controller.dispose()
      }
    },
    attachInput(element) {
      input = element
      const stop = instance.watch((tracker) => {
        void (instance.view(tracker).state as unknown as FileUploadView).value
        controller.syncInput(element)
      })
      return () => {
        stop()
        if (input === element) input = null
        controller.syncInput(null)
      }
    },
    attachStatus(element) {
      controller.setStatusElement(element)
      return () => controller.setStatusElement(null)
    },
    attachDropzone(element, part) {
      const key = part.props.key as string
      const zone = new FileUploadDropzoneController(() => ({
        root: controller,
        button: isZoneButton(view(), part.props),
        setDragState: (dragging, verdict) =>
          update('drags', key, dragging || verdict ? { dragging, verdict } : undefined),
      }))
      zones.set(element, zone)
      zone.setElement(element)
      const sync = () => {
        zone.sync()
        update('buttons', key, isZoneButton(view(), part.props) || undefined)
        checkFileUploadDropzone({
          openOnPressGiven: part.props.openOnPress === true,
          hasTrigger: (view().triggers[key] ?? 0) > 0,
        })
      }
      sync()
      const stopProps = part.watchProps?.(sync)
      const stopState = instance.watch((tracker) => {
        void (instance.view(tracker).state as unknown as FileUploadView).triggers
        sync()
      })
      return () => {
        stopProps?.()
        stopState()
        zone.dispose()
        zones.delete(element)
        update('buttons', key, undefined)
        update('drags', key, undefined)
      }
    },
    attachTrigger(element, part) {
      const zone = part.props.zone as string | undefined
      const count = (by: number) => {
        if (zone !== undefined) {
          update('triggers', zone, (view().triggers[zone] ?? 0) + by || undefined)
        }
      }
      const unregister = controller.registerTrigger(element)
      count(1)
      return () => {
        unregister()
        count(-1)
      }
    },
    attachItem(element, part) {
      const key = part.props.key as string
      items.set(key, element)
      // A preview attached before its Item's element bound (a renderer that binds children first).
      const previewer = previewers.get(key)
      if (previewer?.[1].attached) previewer[0].sync(element)
      return () => {
        if (items.get(key) !== element) return
        items.delete(key)
        previewers.get(key)?.[0].detach()
      }
    },
    attachError(element, part) {
      const item = itemOf(part.props)
      if (!item) return () => {}
      update('errorIds', item.key, element.id || undefined)
      return () => {
        if (view().errorIds[item.key] === element.id) update('errorIds', item.key, undefined)
      }
    },
    attachRemove(element, part) {
      return controller.registerRemove(element, Boolean(itemOf(part.props)?.rejected))
    },
    focus: () => track(true),
    blur(event, root) {
      if (contains(root, event.relatedTarget as Element | null)) return
      const scope = field()
      scope?.setTouched(true)
      track(false)
      if (scope?.validationMode === 'onBlur') {
        scope.validation.commit(fileUploadModel(view(), options()).value)
      }
    },
  }
}

const apis = new WeakMap<AnyInstance, Omit<FileUploadApi, 'fieldScope'>>()
const apiOf = (part: { api: unknown }) => part.api as FileUploadApi

type AnyProps = Record<string, unknown>

/** Whether a Dropzone is a button: `openOnPress` and no Trigger inside it. */
function isZoneButton(state: FileUploadView, props: AnyProps) {
  const openOnPress = (props.openOnPress as boolean | undefined) ?? true
  return openOnPress && !((state.triggers[props.key as string] ?? 0) > 0)
}

const flag = (value: unknown) => (value ? '' : undefined)
const ownId = (props: AnyProps) =>
  (props.id as string | undefined) ?? `base-ui-${String(props.key)}`
const nativeOf = (props: AnyProps, fallback: boolean) =>
  (props.nativeButton as boolean | undefined) ?? fallback
const zoneNative = (props: AnyProps) => nativeOf(props, false)
/** The Trigger is the control while no Dropzone is a button. */
const isControlTrigger = (state: FileUploadView) => Object.keys(state.buttons).length === 0
const labelledBy = (state: FileUploadView, props: AnyProps) =>
  state.labelId ? `${state.labelId} ${ownId(props)}` : undefined
const itemOf = (props: AnyProps) => props.item as FileUploadPartItem | undefined
const clearFocusable = (props: AnyProps) =>
  (props.focusableWhenDisabled as boolean | undefined) ?? true

function isClearDisabled(state: FileUploadView, options: FileUploadOptions) {
  return isLocked(state, options) || (state.value.length === 0 && state.rejections.length === 0)
}

function isNamed(props: AnyProps) {
  return isFileUploadButtonNamed({
    label: props['aria-label'],
    labelledBy: props['aria-labelledby'],
    text: props.text as string | undefined,
  })
}

function previewOf(state: FileUploadView, props: AnyProps) {
  const item = itemOf(props)
  return item ? state.previews[item.key] : undefined
}

const partState = (state: FileUploadView, options: FileUploadOptions) => ({
  disabled: isDisabled(state, options),
  readOnly: options.readOnly,
})

const lockAttrs = {
  'data-disabled': (state: FileUploadView, options: FileUploadOptions) =>
    flag(isDisabled(state, options)),
  'data-readonly': (_: FileUploadView, options: FileUploadOptions) => flag(options.readOnly),
}

const statusStyle = /* @__PURE__ */ styleToString(visuallyHidden as Record<string, unknown>)
const inputStyle = /* @__PURE__ */ styleToString(visuallyHiddenInput as Record<string, unknown>)
const pinnedInputStyle = /* @__PURE__ */ styleToString(
  visuallyHiddenInputPinned as Record<string, unknown>,
)

const keyProp = () => /* @__PURE__ */ opt.value<string>({ internal: true })
const itemProp = () => /* @__PURE__ */ opt.value<FileUploadPartItem | undefined>({ internal: true })
const nativeProp = (fallback: boolean) => /* @__PURE__ */ opt.boolean({ default: fallback })

/**
 * FileUpload as a primitive (01 · The primitive): a Root holding the files and the rules, with
 * `FileUploadController` as its runtime (made by the api, so never on a server): the file input,
 * the picker, drops (a `FileUploadDropzoneController` per bound Dropzone), pastes, the queue of
 * attempts, removal and where focus goes, the status region and the document's drop guard. The
 * Root is its Field's control (`FileUploadFieldLink`), the control element being the first
 * Dropzone that is a button, else the first Trigger. The keyed parts take their key as `key`; the
 * parts placed in an Item take its `FileUploadPartItem` as `item`, and a Trigger inside a Dropzone
 * the Dropzone's key as `zone`. The renderer renders `input` (the file input, which the Field
 * validates) and `status` as the Root's last children.
 */
export const fileUploadPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'file-upload',
  options: fileUploadOptions,
  uses: [
    /* @__PURE__ */ fieldControl({
      value: (state: FileUploadView) => state.value,
      disabled: isDisabled,
      parts: ['dropzone', 'trigger'],
    }),
    /* @__PURE__ */ pressable({
      slot: 'dropzone',
      disabled: (state: FileUploadView, options: FileUploadOptions, props: AnyProps) =>
        isZoneButton(state, props) && isLocked(state, options),
      native: (_: FileUploadOptions, props: AnyProps) => zoneNative(props),
    }),
    /* @__PURE__ */ pressable({
      slot: 'trigger',
      disabled: isLocked,
      native: (_: FileUploadOptions, props: AnyProps) => nativeOf(props, true),
      focusableWhenDisabled: (options: FileUploadOptions) => options.readOnly && !options.disabled,
    }),
    /* @__PURE__ */ pressable({
      slot: 'itemRemove',
      disabled: isLocked,
      native: (_: FileUploadOptions, props: AnyProps) => nativeOf(props, true),
      focusableWhenDisabled: (options: FileUploadOptions) => options.readOnly && !options.disabled,
    }),
    /* @__PURE__ */ pressable({
      slot: 'clear',
      disabled: isClearDisabled,
      native: (_: FileUploadOptions, props: AnyProps) => nativeOf(props, true),
      focusableWhenDisabled: (_: FileUploadOptions, props: AnyProps) => clearFocusable(props),
    }),
  ],
  state: () => ({
    rejections: NO_REJECTIONS,
    dragging: false,
    documentDragging: false,
    processing: false,
    drags: {} as Readonly<Record<string, FileUploadDrag>>,
    triggers: {} as Readonly<Record<string, number>>,
    buttons: {} as Readonly<Record<string, true>>,
    errorIds: {} as Readonly<Record<string, string>>,
    previews: {} as Readonly<Record<string, FileUploadPreview>>,
    labelId: undefined as string | undefined,
    box: {} as FileUploadView['box'],
  }),
  api: (context) => {
    const { instance } = context
    let api = apis.get(instance)
    if (!api) apis.set(instance, (api = createApi(context as never)))
    // A renderer that keeps a destroyed instance (StrictMode) builds the api again and binds the
    // parts to the same controller, which listens to the document again.
    const { controller } = api
    context.own(() => controller.dispose())
    return api
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        // The Root is not the labelled element: the Dropzone or the Trigger is.
        id: () => undefined,
        'aria-labelledby': () => undefined,
        'aria-describedby': () => undefined,
        'aria-invalid': () => undefined,
        ...lockAttrs,
        'data-required': (_, options) => flag(options.required),
        'data-dragging': (state) => flag(state.dragging),
        'data-document-dragging': (state) => flag(state.documentDragging),
        'data-processing': (state) => flag(state.processing),
        'data-max-reached': (state, options) => flag(fileUploadModel(state, options).maxReached),
      },
      on: {
        paste: (event, part) => apiOf(part).controller.handlePaste(event),
        focusin: (_, part) => apiOf(part).focus(),
        focusout: (event, part) => apiOf(part).blur(event, part.el),
      },
      bind: (el, part) => apiOf(part).attachRoot(el as HTMLElement, part),
      state: (state, options) => ({
        ...partState(state, options),
        required: options.required,
        dragging: state.dragging,
        documentDragging: state.documentDragging,
        processing: state.processing,
        maxReached: fileUploadModel(state, options).maxReached,
      }),
    }),
    dropzone: slot({
      props: {
        key: keyProp(),
        id: /* @__PURE__ */ opt.string(),
        openOnPress: /* @__PURE__ */ opt.value<boolean | undefined>(),
        nativeButton: nativeProp(false),
      },
      attrs: {
        id: (state, _, props) => (isZoneButton(state, props) ? ownId(props) : undefined),
        'aria-labelledby': (state, _, props) =>
          isZoneButton(state, props) ? labelledBy(state, props) : undefined,
        'aria-describedby': /* @__PURE__ */ ref(
          'fieldDescription',
          undefined,
          (state: FileUploadView, _: FileUploadOptions, props: AnyProps) =>
            isZoneButton(state, props),
        ),
        'aria-invalid': () => undefined,
        role: (state, _, props) =>
          isZoneButton(state, props) && !zoneNative(props) ? 'button' : undefined,
        type: (state, _, props) =>
          isZoneButton(state, props) && zoneNative(props) ? 'button' : undefined,
        tabindex: (state, options, props) => {
          if (!isZoneButton(state, props)) return undefined
          return !zoneNative(props) && !focusableLocked(state, options) && isLocked(state, options)
            ? '-1'
            : '0'
        },
        disabled: (state, options, props) =>
          isZoneButton(state, props) &&
          zoneNative(props) &&
          !focusableLocked(state, options) &&
          isLocked(state, options)
            ? ''
            : undefined,
        'aria-disabled': (state, options, props) =>
          isZoneButton(state, props) &&
          isLocked(state, options) &&
          (!zoneNative(props) || focusableLocked(state, options))
            ? 'true'
            : undefined,
        ...lockAttrs,
        'data-dragging': (state, _, props) => flag(state.drags[props.key as string]?.dragging),
        'data-drag-accept': (state, _, props) =>
          flag(state.drags[props.key as string]?.verdict === 'accept'),
        'data-drag-reject': (state, _, props) =>
          flag(state.drags[props.key as string]?.verdict === 'reject'),
      },
      on: {
        dragenter: (event, { el }) => zones.get(el)?.handleDragEnter(event),
        dragover: (event, { el }) => zones.get(el)?.handleDragOver(event),
        dragleave: (event, { el }) => zones.get(el)?.handleDragLeave(event),
        drop: (event, { el }) => zones.get(el)?.handleDrop(event),
      },
      press: ({ el }, event) => zones.get(el)?.handleClick(event as MouseEvent),
      bind: (el, part) => apiOf(part).attachDropzone(el as HTMLElement, part),
      state: (state, options, props) => ({
        ...partState(state, options),
        dragging: Boolean(state.drags[props.key as string]?.dragging),
        dragVerdict: state.drags[props.key as string]?.verdict ?? null,
      }),
    }),
    trigger: slot({
      props: {
        key: keyProp(),
        id: /* @__PURE__ */ opt.string(),
        /** The key of the Dropzone the Trigger is placed in. */
        zone: /* @__PURE__ */ opt.string({ internal: true }),
        nativeButton: nativeProp(true),
      },
      attrs: {
        id: (_, __, props) => ownId(props),
        'aria-labelledby': (state, _, props) =>
          isControlTrigger(state) ? labelledBy(state, props) : undefined,
        'aria-describedby': /* @__PURE__ */ ref(
          'fieldDescription',
          undefined,
          (state: FileUploadView) => isControlTrigger(state),
        ),
        'aria-invalid': () => undefined,
        ...lockAttrs,
      },
      press: (part) => apiOf(part).controller.open(),
      bind: (el, part) => apiOf(part).attachTrigger(el as HTMLElement, part),
      state: partState,
    }),
    list: slot({
      props: {
        rejected: /* @__PURE__ */ opt.boolean({ default: false }),
      },
      attrs: {
        'data-rejected': (_, __, props) => flag(props.rejected),
        'data-empty': (state, _, props) =>
          flag(getFileUploadListFiles(state, props.rejected).length === 0),
      },
      state: (state, _, props) => ({
        rejected: props.rejected,
        empty: getFileUploadListFiles(state, props.rejected).length === 0,
      }),
    }),
    item: slot({
      props: {
        key: keyProp(),
        file: /* @__PURE__ */ opt.value<File>(),
        status: /* @__PURE__ */ opt.string(),
        rejected: /* @__PURE__ */ opt.boolean({ internal: true }),
      },
      attrs: {
        'data-rejected': (_, __, props) => flag(props.rejected),
        'data-status': (_, __, props) => props.status || undefined,
        ...lockAttrs,
      },
      bind: (el, part) => apiOf(part).attachItem(el as HTMLElement, part),
      state: (state, options, props) => ({
        ...getFileUploadItemState(
          fileUploadModel(state, options),
          props.file as File,
          Boolean(props.rejected),
        ),
        status: props.status,
        ...partState(state, options),
      }),
    }),
    itemPreview: slot({
      props: {
        key: keyProp(),
        item: itemProp(),
        alt: /* @__PURE__ */ opt.string({ default: '' }),
      },
      attrs: {
        src: (state, _, props) => previewOf(state, props)?.url,
        alt: (_, __, props) => props.alt,
        'data-status': (state, _, props) => previewOf(state, props)?.status,
      },
      present: (state, _, props) => {
        const preview = previewOf(state, props)
        return preview !== undefined && preview.status !== 'error'
      },
      instant: true,
      on: {
        load: (_, part) => {
          const item = itemOf(part.props)
          if (item) apiOf(part).setPreviewStatus(item.key, 'loaded')
        },
        error: (_, part) => {
          const item = itemOf(part.props)
          if (item) apiOf(part).setPreviewStatus(item.key, 'error')
        },
      },
      state: (state, _, props) => ({ status: previewOf(state, props)?.status ?? 'loading' }),
    }),
    itemName: slot({ props: { key: keyProp(), item: itemProp() } }),
    itemSize: slot({ props: { key: keyProp(), item: itemProp() } }),
    itemError: slot({
      props: { key: keyProp(), item: itemProp(), id: /* @__PURE__ */ opt.string() },
      attrs: { id: (_, __, props) => ownId(props) },
      present: (state, options, props) => {
        const item = itemOf(props)
        return (
          item !== undefined && getFileUploadPartItemState(state, options, item).errors.length > 0
        )
      },
      instant: true,
      bind: (el, part) => apiOf(part).attachError(el as HTMLElement, part),
    }),
    itemRemove: slot({
      props: {
        key: keyProp(),
        item: itemProp(),
        nativeButton: nativeProp(true),
        'aria-label': /* @__PURE__ */ opt.string(),
        'aria-labelledby': /* @__PURE__ */ opt.string(),
        /** The text of the children, which names the button in place of the label. */
        text: /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        'aria-label': (state, options, props) => {
          const item = itemOf(props)
          if (props['aria-label'] !== undefined) return props['aria-label']
          return !item || isNamed(props)
            ? undefined
            : getFileUploadRemoveLabel(fileUploadModel(state, options), item.file, item.rejected)
        },
        'aria-labelledby': (_, __, props) => props['aria-labelledby'],
        'aria-describedby': (state, _, props) => {
          const item = itemOf(props)
          return item ? state.errorIds[item.key] : undefined
        },
        ...lockAttrs,
      },
      press: (part, event) => {
        const item = itemOf(part.props)
        if (item && !isLocked(part.state, part.options)) {
          apiOf(part).controller.remove(item.file, item.rejected, event, part.el as HTMLElement)
        }
      },
      bind: (el, part) => apiOf(part).attachRemove(el as HTMLElement, part),
      state: partState,
    }),
    clear: slot({
      props: {
        nativeButton: nativeProp(true),
        focusableWhenDisabled: /* @__PURE__ */ opt.boolean({ default: true }),
        'aria-label': /* @__PURE__ */ opt.string(),
        'aria-labelledby': /* @__PURE__ */ opt.string(),
        text: /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        'aria-label': (state, options, props) =>
          props['aria-label'] ??
          (isNamed(props) ? undefined : fileUploadModel(state, options).labels.clear),
        'aria-labelledby': (_, __, props) => props['aria-labelledby'],
        // `aria-disabled` only while it is: a focusable native button would get `false`.
        'aria-disabled': (state, options, props) =>
          isClearDisabled(state, options) && (clearFocusable(props) || !nativeOf(props, true))
            ? 'true'
            : undefined,
        'data-disabled': (state, options) => flag(isClearDisabled(state, options)),
      },
      press: (part, event) => {
        if (!isClearDisabled(part.state, part.options)) apiOf(part).controller.clear(event)
      },
      state: (state, options) => ({ disabled: isClearDisabled(state, options) }),
    }),
    input: slot({
      attrs: {
        type: 'file',
        id: (state) => state.field.id,
        name: (state, options) => state.field.name ?? options.name,
        form: (_, options) => options.form,
        accept: (_, options) => options.accept || undefined,
        multiple: (_, options) => flag(options.multiple),
        capture: (_, options) => options.capture,
        webkitdirectory: (_, options) => flag(options.directory),
        required: (_, options) => flag(options.required),
        disabled: (state, options) => flag(isDisabled(state, options)),
        tabindex: '-1',
        'aria-hidden': 'true',
        style: (state, options) =>
          (state.field.name ?? options.name) ? inputStyle : pinnedInputStyle,
      },
      on: {
        focus: (_, part) => apiOf(part).controller.getControlElement()?.focus(),
        click: (event, part) => apiOf(part).controller.handleInputClick(event),
        change: (event, part) => apiOf(part).controller.handleInputChange(event),
        // Chrome shows no validation message for a zero-size input: grow it where it is shown.
        invalid: (_, { el }) => {
          ;(el as HTMLElement).style.width = '1px'
          ;(el as HTMLElement).style.height = '1px'
        },
      },
      bind: (el, part) => apiOf(part).attachInput(el as HTMLInputElement),
    }),
    status: slot({
      attrs: { role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true', style: statusStyle },
      bind: (el, part) => apiOf(part).attachStatus(el as HTMLElement),
    }),
    // `fieldControl`'s references, named here so the parts' `ref` entries type-check (rule 13).
    fieldLabel: slot({ present: () => false }),
    fieldDescription: slot({ present: () => false }),
  }),
})

/** The tag each part renders by default. */
export const fileUploadTags = {
  root: 'div',
  dropzone: 'div',
  trigger: 'button',
  list: 'ul',
  item: 'li',
  itemPreview: 'img',
  itemName: 'span',
  itemSize: 'span',
  itemError: 'span',
  itemRemove: 'button',
  clear: 'button',
  input: 'input',
  status: 'div',
} as const

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const fileUploadSamples = {
  value: [['a.txt', 'b.png'], []],
  defaultValue: [undefined, ['c.pdf']],
  name: [undefined, 'files'],
}

export const fileUploadTree: PartTree = {
  component: 'FileUpload',
  root: {
    part: 'Field.Root',
    when: 'field',
    children: [
      { part: 'Field.Label', children: ['Attachments'] },
      {
        part: 'Root',
        keep: true,
        options: true,
        bind: {
          value: { from: 'value', files: true },
          defaultValue: { from: 'defaultValue', files: true },
        },
        handlers: { onValueChange: 'value?' },
        children: [
          {
            part: 'Dropzone',
            bind: { openOnPress: 'openOnPress' },
            children: [
              'Drop files here',
              { part: 'Trigger', when: 'trigger', children: ['Browse'] },
            ],
          },
          {
            part: 'List',
            fn: { args: ['$file'] },
            children: [
              {
                part: 'Item',
                props: { status: 'done' },
                bind: { file: '$file' },
                children: [
                  { part: 'ItemPreview' },
                  { part: 'ItemName' },
                  { part: 'ItemSize' },
                  { part: 'ItemError' },
                  { part: 'ItemRemove' },
                ],
              },
            ],
          },
          { part: 'List', props: { rejected: true } },
          { part: 'Clear', when: 'clear', children: ['Clear all'] },
        ],
      },
      { part: 'Field.Description', children: ['Up to 5 MB each'] },
    ],
  },
}
