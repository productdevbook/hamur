import { REASONS } from './events'
import { fieldValidityMapping } from './field'
import { formatPaginationLabel } from './pagination'
import { formatNumber } from './range'

/**
 * The pure decisions of FileUpload: `accept` matching, the checks and their rejection codes, the
 * room left under `maxFiles`, duplicates, add or replace, sizes with `Intl`, the texts and the
 * model. Nothing here reads the DOM; a `File` is read only through `name`, `size`, `type`,
 * `lastModified` and `webkitRelativePath`.
 */

export type FileUploadChangeReason =
  | typeof REASONS.inputChange
  | typeof REASONS.drop
  | typeof REASONS.inputPaste
  | typeof REASONS.itemRemovePress
  | typeof REASONS.clearPress
  | typeof REASONS.imperativeAction
  | typeof REASONS.none

/** The reason of an attempt that brings files: the picker, a drop, a paste or `actionsRef`. */
export type FileUploadAddReason =
  | typeof REASONS.inputChange
  | typeof REASONS.drop
  | typeof REASONS.inputPaste
  | typeof REASONS.imperativeAction

export type FileUploadErrorCode =
  | 'duplicate'
  | 'file-invalid-type'
  | 'file-too-large'
  | 'file-too-small'
  | 'too-many-files'
  | 'custom'

export interface FileUploadError {
  code: FileUploadErrorCode
  message: string
}

export interface FileUploadRejection {
  file: File
  errors: FileUploadError[]
}

/** What a drag over a Dropzone would do, read from the kinds and types of its items. */
export type FileUploadDragVerdict = 'accept' | 'reject' | 'unknown'

/** The fields of a `File` FileUpload reads. */
type FileLike = Pick<File, 'name' | 'size' | 'type' | 'lastModified'> & {
  webkitRelativePath?: string
}

// ---------------------------------------------------------------------------------------------
// Identity
// ---------------------------------------------------------------------------------------------

const ids = new WeakMap<object, string>()
const paths = new WeakMap<object, string>()
let nextId = 0

/** A stable id of `file` for its whole life, used as a key. */
export function getFileUploadId(file: File) {
  let id = ids.get(file)
  if (id === undefined) {
    nextId += 1
    id = `file-${nextId}`
    ids.set(file, id)
  }
  return id
}

/** Records the path of a file read from a dropped folder (`folder/sub/name.txt`). */
export function setFileUploadPath(file: File, path: string) {
  paths.set(file, path)
}

/** The relative path of a file: from a dropped folder, else `webkitRelativePath`, else `""`. */
export function getFileUploadPath(file: File) {
  return paths.get(file) ?? (file as FileLike).webkitRelativePath ?? ''
}

/** The duplicate key: name, size, type, `lastModified` and the relative path. */
export function getFileKey(file: File) {
  return JSON.stringify([
    file.name,
    file.size,
    file.type,
    file.lastModified,
    getFileUploadPath(file),
  ])
}

// ---------------------------------------------------------------------------------------------
// Accept
// ---------------------------------------------------------------------------------------------

export interface FileUploadAccept {
  /** `.pdf` */
  extensions: string[]
  /** `image` of `image/*` */
  wildcards: string[]
  /** `application/pdf` */
  types: string[]
  /** Whether no token was given: everything is accepted. */
  any: boolean
}

const acceptCache = new Map<string, FileUploadAccept>()

/** Splits HTML's `accept` token string on commas, trimmed and lowercase. */
export function parseFileUploadAccept(accept: string | null | undefined): FileUploadAccept {
  const source = accept ?? ''
  const cached = acceptCache.get(source)
  if (cached) {
    return cached
  }
  const result: FileUploadAccept = { extensions: [], wildcards: [], types: [], any: true }
  for (const raw of source.split(',')) {
    const token = raw.trim().toLowerCase()
    if (token === '') {
      continue
    }
    result.any = false
    if (token.startsWith('.')) {
      result.extensions.push(token)
    } else if (token.endsWith('/*')) {
      result.wildcards.push(token.slice(0, -2))
    } else {
      result.types.push(stripParameters(token))
    }
  }
  acceptCache.set(source, result)
  return result
}

function stripParameters(type: string) {
  return type.split(';')[0].trim().toLowerCase()
}

function getAccept(accept: string | FileUploadAccept | null | undefined) {
  return typeof accept === 'object' && accept !== null ? accept : parseFileUploadAccept(accept)
}

/** Whether a MIME type matches one of the MIME tokens (`type/*` or exact). */
function isTypeAccepted(type: string, accept: FileUploadAccept) {
  const mime = stripParameters(type)
  if (mime === '') {
    return false
  }
  const slash = mime.indexOf('/')
  const major = slash === -1 ? mime : mime.slice(0, slash)
  return accept.types.includes(mime) || accept.wildcards.includes(major)
}

/**
 * Whether `file` matches `accept`: by the end of its name for a `.ext` token (any case), by the
 * part of its type before `/` for `type/*` (any type), by its type without parameters otherwise.
 * An empty type matches only extensions; an empty `accept` accepts everything.
 */
export function isFileAccepted(
  file: Pick<File, 'name' | 'type'>,
  accept: string | FileUploadAccept | null | undefined,
) {
  const parsed = getAccept(accept)
  if (parsed.any) {
    return true
  }
  const name = file.name.toLowerCase()
  if (parsed.extensions.some((extension) => name.endsWith(extension))) {
    return true
  }
  return isTypeAccepted(file.type, parsed)
}

// ---------------------------------------------------------------------------------------------
// Sizes
// ---------------------------------------------------------------------------------------------

const SIZE_UNITS = ['byte', 'kilobyte', 'megabyte', 'gigabyte', 'terabyte', 'petabyte'] as const

const SIZE_OPTIONS = SIZE_UNITS.map((unit): Intl.NumberFormatOptions => ({
  style: 'unit',
  unit,
  unitDisplay: 'short',
  maximumSignificantDigits: 3,
}))

/**
 * `bytes` in decimal steps (1 kB = 1000 B) with `Intl.NumberFormat`'s short unit style and three
 * significant digits: "1.23 MB", "2,5 MB" in German, "0 byte". A value that would round to 1000
 * of a unit takes the next one.
 */
export function formatFileSize(bytes: number, locale?: Intl.LocalesArgument) {
  const value = Number.isFinite(bytes) && bytes > 0 ? bytes : 0
  let index = 0
  let scaled = value
  while (index < SIZE_UNITS.length - 1 && Number(scaled.toPrecision(3)) >= 1000) {
    index += 1
    scaled = value / 1000 ** index
  }
  return formatNumber(scaled, locale, SIZE_OPTIONS[index])
}

// ---------------------------------------------------------------------------------------------
// Texts
// ---------------------------------------------------------------------------------------------

/**
 * The texts of FileUpload. `{name}`, `{count}`, `{reason}`, `{maxSize}`, `{minSize}` and
 * `{maxFiles}` are replaced; numbers and sizes are formatted with `locale`.
 */
export interface FileUploadLabels {
  /** The `aria-label` of ItemRemove in the list of files. */
  remove: string
  /** The `aria-label` of ItemRemove in the list of rejections. */
  dismiss: string
  /** The `aria-label` of Clear. */
  clear: string
  /** Announced when several files are added. */
  added: string
  /** Announced when one file is added. */
  addedOne: string
  /** Announced when a file is removed. */
  removed: string
  /** Announced when Clear removes the files. */
  cleared: string
  /** Announced when several files are rejected. */
  rejected: string
  /** Announced when one file is rejected. */
  rejectedOne: string
  /** The message of `file-invalid-type`. */
  invalidType: string
  /** The message of `file-too-large`. */
  tooLarge: string
  /** The message of `file-too-small`. */
  tooSmall: string
  /** The message of `too-many-files` with `multiple`. */
  tooMany: string
  /** The message of `too-many-files` when one file is allowed. */
  tooManyOne: string
  /** The message of `duplicate`. */
  duplicate: string
  /** Announced when files are dragged over a Dropzone; empty is not announced. */
  dragEnter: string
  /** Announced when the drag leaves a Dropzone; empty is not announced. */
  dragLeave: string
}

export const DEFAULT_FILE_UPLOAD_LABELS: FileUploadLabels = {
  remove: 'Remove {name}',
  dismiss: 'Dismiss {name}',
  clear: 'Remove all files',
  added: '{count} files added',
  addedOne: '{name} added',
  removed: '{name} removed',
  cleared: 'All files removed',
  rejected: '{count} files were not added',
  rejectedOne: '{name} was not added: {reason}',
  invalidType: 'File type not accepted',
  tooLarge: 'File must be smaller than {maxSize}',
  tooSmall: 'File must be at least {minSize}',
  tooMany: 'You can add up to {maxFiles} files',
  tooManyOne: 'You can add only one file',
  duplicate: 'File already added',
  dragEnter: '',
  dragLeave: '',
}

/** The labels with the application's overrides applied; an `undefined` override is ignored. */
export function getFileUploadLabels(
  labels: Partial<FileUploadLabels> | undefined,
): FileUploadLabels {
  const result = { ...DEFAULT_FILE_UPLOAD_LABELS }
  if (labels) {
    for (const key of Object.keys(labels) as (keyof FileUploadLabels)[]) {
      const value = labels[key]
      if (value !== undefined) {
        result[key] = value
      }
    }
  }
  return result
}

/** Replaces the `{placeholder}`s of `template`; an unknown one stays as written. */
export function formatFileUploadLabel(
  template: string,
  values: Record<string, number | string | null | undefined>,
) {
  return formatPaginationLabel(template, values)
}

/** The messages of a rejection joined, as ItemError and the announcement show them. */
export function getFileUploadErrorText(errors: readonly FileUploadError[]) {
  return errors.map((error) => error.message).join('. ')
}

// ---------------------------------------------------------------------------------------------
// Checks
// ---------------------------------------------------------------------------------------------

export interface FileUploadRules {
  accept?: string | null | undefined
  multiple: boolean
  /** With `multiple`: the most files the value holds. */
  maxFiles?: number | null | undefined
  /** Bytes, inclusive. */
  maxSize?: number | null | undefined
  /** Bytes, inclusive. */
  minSize?: number | null | undefined
  labels: FileUploadLabels
  locale?: Intl.LocalesArgument | undefined
}

/** The most files the value can hold: 1 without `multiple`, `maxFiles` (or no limit) with it. */
export function getFileUploadLimit(rules: Pick<FileUploadRules, 'multiple' | 'maxFiles'>) {
  if (!rules.multiple) {
    return 1
  }
  const { maxFiles } = rules
  return maxFiles == null || !Number.isFinite(maxFiles) || maxFiles < 0
    ? Infinity
    : Math.floor(maxFiles)
}

/**
 * The number of files that can still join the value: without `multiple` a new file replaces the
 * old one, so one; with it, `maxFiles` minus the files held, at least 0.
 */
export function getFileUploadRoom(
  value: readonly File[],
  rules: Pick<FileUploadRules, 'multiple' | 'maxFiles'>,
) {
  if (!rules.multiple) {
    return 1
  }
  return Math.max(0, getFileUploadLimit(rules) - value.length)
}

function getTooManyError(rules: FileUploadRules): FileUploadError {
  const limit = getFileUploadLimit(rules)
  const template = limit === 1 ? rules.labels.tooManyOne : rules.labels.tooMany
  return {
    code: 'too-many-files',
    message: formatFileUploadLabel(template, {
      maxFiles: formatNumber(limit, rules.locale),
    }),
  }
}

/**
 * The built-in checks of one file, in order: `file-invalid-type`, `file-too-large`,
 * `file-too-small`. Duplicates and the room are checked against the attempt by
 * `resolveFileUploadAdd`.
 */
export function getFileUploadFileErrors(file: File, rules: FileUploadRules): FileUploadError[] {
  const errors: FileUploadError[] = []
  const { labels, locale } = rules
  if (!isFileAccepted(file, rules.accept)) {
    errors.push({ code: 'file-invalid-type', message: labels.invalidType })
  }
  if (rules.maxSize != null && file.size > rules.maxSize) {
    errors.push({
      code: 'file-too-large',
      message: formatFileUploadLabel(labels.tooLarge, {
        maxSize: formatFileSize(rules.maxSize, locale),
      }),
    })
  }
  if (rules.minSize != null && file.size < rules.minSize) {
    errors.push({
      code: 'file-too-small',
      message: formatFileUploadLabel(labels.tooSmall, {
        minSize: formatFileSize(rules.minSize, locale),
      }),
    })
  }
  return errors
}

/** What `validate` returned for a file: `null` accepts it, a message or messages reject it. */
export type FileUploadValidateResult = string | readonly string[] | null | undefined

/** The `custom` errors of a `validate` result. */
export function getFileUploadCustomErrors(result: FileUploadValidateResult): FileUploadError[] {
  if (result == null) {
    return []
  }
  const messages = typeof result === 'string' ? [result] : result
  return messages.map((message) => ({ code: 'custom', message }))
}

/**
 * The files of an attempt that pass the duplicate and built-in checks, which `validate` is asked
 * about next; the others fail without it.
 */
export function getFileUploadCandidates(
  value: readonly File[],
  incoming: readonly File[],
  rules: FileUploadRules,
): File[] {
  const result: File[] = []
  const seen = getValueKeys(value, rules)
  for (const file of incoming) {
    const key = getFileKey(file)
    const duplicate = seen.has(key)
    seen.add(key)
    if (!duplicate && getFileUploadFileErrors(file, rules).length === 0) {
      result.push(file)
    }
  }
  return result
}

function getValueKeys(value: readonly File[], rules: Pick<FileUploadRules, 'multiple'>) {
  // Without `multiple` a pick replaces the file, so the file held is not a duplicate of it.
  return new Set(rules.multiple ? value.map(getFileKey) : [])
}

export interface FileUploadAddResult {
  /** The next value; the same array when nothing was added. */
  value: File[]
  /** The files that joined the value, in order. */
  added: File[]
  /** The files the value no longer holds: the replaced one without `multiple`. */
  removed: File[]
  rejected: FileUploadRejection[]
}

/**
 * One attempt of the picker, a drop or a paste. For each incoming file in order: `duplicate`
 * (already in the value with `multiple`, or earlier in this attempt), then `file-invalid-type`,
 * `file-too-large`, `file-too-small`, then the `custom` errors `validate` gave. The files that
 * pass fill the room: without `multiple` exactly one passing file replaces the value and two or
 * more are all rejected `too-many-files`; with it they append until `maxFiles` and the rest are rejected
 * `too-many-files`. A rejection never touches the value; picking the file already held without
 * `multiple` changes nothing.
 */
export function resolveFileUploadAdd(
  value: readonly File[],
  incoming: readonly File[],
  rules: FileUploadRules & {
    /** The `custom` errors of each file `validate` was asked about. */
    customErrors?: ReadonlyMap<File, readonly FileUploadError[]> | undefined
  },
): FileUploadAddResult {
  const failed = new Map<File, FileUploadError[]>()
  const passing: File[] = []
  const seen = getValueKeys(value, rules)
  for (const file of incoming) {
    const key = getFileKey(file)
    const errors: FileUploadError[] = []
    if (seen.has(key)) {
      errors.push({ code: 'duplicate', message: rules.labels.duplicate })
    }
    seen.add(key)
    errors.push(...getFileUploadFileErrors(file, rules))
    if (errors.length === 0) {
      errors.push(...(rules.customErrors?.get(file) ?? []))
    }
    if (errors.length > 0) {
      failed.set(file, errors)
    } else {
      passing.push(file)
    }
  }

  let accepted: File[]
  if (!rules.multiple) {
    accepted = passing.length === 1 ? passing : []
  } else {
    accepted = passing.slice(0, getFileUploadRoom(value, rules))
  }
  const tooMany = getTooManyError(rules)
  for (const file of passing) {
    if (!accepted.includes(file)) {
      failed.set(file, [tooMany])
    }
  }
  const rejected = incoming
    .filter((file) => failed.has(file))
    .map((file) => ({ file, errors: failed.get(file)! }))

  if (accepted.length === 0) {
    return { value: value as File[], added: [], removed: [], rejected }
  }
  if (!rules.multiple) {
    const [file] = accepted
    if (value.length === 1 && getFileKey(value[0]) === getFileKey(file)) {
      return { value: value as File[], added: [], removed: [], rejected }
    }
    return { value: [file], added: [file], removed: value.slice(), rejected }
  }
  return { value: [...value, ...accepted], added: accepted, removed: [], rejected }
}

/** The value without `file`, compared by identity, so two files with one name stay apart. */
export function removeFileUploadFile(value: readonly File[], file: File): File[] {
  return value.filter((item) => item !== file)
}

/** The rejections without the one of `file`. */
export function removeFileUploadRejection(
  rejections: readonly FileUploadRejection[],
  file: File,
): FileUploadRejection[] {
  return rejections.filter((rejection) => rejection.file !== file)
}

// ---------------------------------------------------------------------------------------------
// Drag
// ---------------------------------------------------------------------------------------------

/** A `DataTransferItem` as `dragenter` and `dragover` expose it: its kind and type only. */
export interface FileUploadDragItem {
  kind: string
  type: string
}

/**
 * The verdict of a drag from its items. `reject`: no file item, too many files for the room (two
 * or more without `multiple`, any with no room left), or every file item has a type that no MIME
 * token matches and `accept` has no extension token. `accept`: every file item has a type a MIME
 * token matches (any type without `accept`) and the count fits. `unknown` otherwise: no items
 * (Safari), empty types, extension tokens. Size and `validate` wait for the drop.
 */
export function getFileUploadDragVerdict(options: {
  items: readonly FileUploadDragItem[] | null | undefined
  accept?: string | null | undefined
  multiple: boolean
  /** `getFileUploadRoom` of the value. */
  room: number
}): FileUploadDragVerdict {
  const items = options.items ?? []
  if (items.length === 0) {
    return 'unknown'
  }
  const files = items.filter((item) => item.kind === 'file')
  if (files.length === 0) {
    return 'reject'
  }
  if ((!options.multiple && files.length > 1) || options.room <= 0) {
    return 'reject'
  }
  const accept = parseFileUploadAccept(options.accept)
  if (accept.any) {
    return 'accept'
  }
  const typed = files.every((item) => stripParameters(item.type) !== '')
  if (typed && accept.extensions.length === 0) {
    if (files.every((item) => !isTypeAccepted(item.type, accept))) {
      return 'reject'
    }
  }
  if (typed && files.every((item) => isTypeAccepted(item.type, accept))) {
    return 'accept'
  }
  return 'unknown'
}

// ---------------------------------------------------------------------------------------------
// Announcements
// ---------------------------------------------------------------------------------------------

/**
 * The text of the status region after a change or an attempt: what was added, removed or
 * cleared, then what was rejected ("2 files added. photo.heic was not added: File type not
 * accepted"). Empty when there is nothing to say.
 */
export function getFileUploadAnnouncement(options: {
  added?: readonly File[] | undefined
  removed?: readonly File[] | undefined
  cleared?: boolean | undefined
  rejected?: readonly FileUploadRejection[] | undefined
  labels: FileUploadLabels
  locale?: Intl.LocalesArgument | undefined
}) {
  const { labels, locale } = options
  const added = options.added ?? []
  const removed = options.removed ?? []
  const rejected = options.rejected ?? []
  const parts: string[] = []
  if (options.cleared) {
    parts.push(labels.cleared)
  } else if (removed.length > 0 && added.length === 0) {
    for (const file of removed) {
      parts.push(formatFileUploadLabel(labels.removed, { name: file.name }))
    }
  }
  if (added.length === 1) {
    parts.push(formatFileUploadLabel(labels.addedOne, { name: added[0].name }))
  } else if (added.length > 1) {
    parts.push(
      formatFileUploadLabel(labels.added, {
        count: formatNumber(added.length, locale),
        name: added[0].name,
      }),
    )
  }
  if (rejected.length === 1) {
    parts.push(
      formatFileUploadLabel(labels.rejectedOne, {
        name: rejected[0].file.name,
        reason: getFileUploadErrorText(rejected[0].errors),
      }),
    )
  } else if (rejected.length > 1) {
    parts.push(
      formatFileUploadLabel(labels.rejected, { count: formatNumber(rejected.length, locale) }),
    )
  }
  return parts.filter((part) => part !== '').join('. ')
}

// ---------------------------------------------------------------------------------------------
// Field
// ---------------------------------------------------------------------------------------------

/** Whether the value differs from the initial one, by identity and order. */
export function isFileUploadDirty(value: readonly File[], initialValue: unknown) {
  if (!Array.isArray(initialValue)) {
    return value.length > 0
  }
  return (
    value.length !== initialValue.length ||
    value.some((file, index) => file !== initialValue[index])
  )
}

/** Whether the value holds a file. */
export function isFileUploadFilled(value: readonly File[] | null | undefined) {
  return (value?.length ?? 0) > 0
}

/** Two lists of files with the same files in the same order. */
export function areFileUploadFilesEqual(
  a: ArrayLike<File> | null | undefined,
  b: ArrayLike<File> | null | undefined,
) {
  const left = a ?? []
  const right = b ?? []
  if (left.length !== right.length) {
    return false
  }
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) {
      return false
    }
  }
  return true
}

// ---------------------------------------------------------------------------------------------
// Model
// ---------------------------------------------------------------------------------------------

const NO_FILES: File[] = []
const NO_REJECTIONS: FileUploadRejection[] = []
const NO_ERRORS: FileUploadError[] = []

export interface FileUploadInput {
  value: readonly File[] | null | undefined
  /** The last attempt's rejections. */
  rejections?: readonly FileUploadRejection[] | undefined
  accept?: string | null | undefined
  multiple: boolean
  maxFiles?: number | null | undefined
  maxSize?: number | null | undefined
  minSize?: number | null | undefined
  disabled: boolean
  readOnly: boolean
  required: boolean
  labels?: Partial<FileUploadLabels> | undefined
  locale?: Intl.LocalesArgument | undefined
}

export interface FileUploadModel extends FileUploadRules {
  value: readonly File[]
  rejections: readonly FileUploadRejection[]
  disabled: boolean
  readOnly: boolean
  required: boolean
  /** The most files the value can hold. */
  limit: number
  /** The files that can still join the value. */
  room: number
  /** `multiple` and the value holds `maxFiles`. */
  maxReached: boolean
  /** Whether the value is longer than `limit`: a controlled value the component shows as given. */
  overLimit: boolean
  /** Whether nothing can change the files: disabled or read-only. */
  locked: boolean
}

export function getFileUploadModel(input: FileUploadInput): FileUploadModel {
  const value = input.value ?? NO_FILES
  const rules = {
    accept: input.accept,
    multiple: input.multiple,
    maxFiles: input.maxFiles,
    maxSize: input.maxSize,
    minSize: input.minSize,
  }
  const limit = getFileUploadLimit(rules)
  return {
    ...rules,
    labels: getFileUploadLabels(input.labels),
    locale: input.locale,
    value,
    rejections: input.rejections ?? NO_REJECTIONS,
    disabled: input.disabled,
    readOnly: input.readOnly,
    required: input.required,
    limit,
    room: getFileUploadRoom(value, rules),
    maxReached: input.multiple && Number.isFinite(limit) && value.length >= limit,
    overLimit: value.length > limit,
    locked: input.disabled || input.readOnly,
  }
}

export interface FileUploadItemState {
  file: File
  name: string
  size: number
  type: string
  /** The relative path from a folder, else `""`. */
  path: string
  /** The position in its list. */
  index: number
  /** Whether the item is in the list of rejections. */
  rejected: boolean
  /** The errors of a rejected file; empty otherwise. */
  errors: readonly FileUploadError[]
}

/** The state of the Item of `file`; `rejected` reads its errors from the model's rejections. */
export function getFileUploadItemState(
  model: FileUploadModel,
  file: File,
  rejected: boolean,
): FileUploadItemState {
  const list = rejected ? model.rejections.map((rejection) => rejection.file) : model.value
  const errors = rejected
    ? (model.rejections.find((rejection) => rejection.file === file)?.errors ?? NO_ERRORS)
    : NO_ERRORS
  return {
    file,
    name: file.name,
    size: file.size,
    type: file.type,
    path: getFileUploadPath(file),
    index: list.indexOf(file),
    rejected,
    errors,
  }
}

/** The `aria-label` of an ItemRemove: `labels.remove`, or `labels.dismiss` for a rejection. */
export function getFileUploadRemoveLabel(model: FileUploadModel, file: File, rejected: boolean) {
  return formatFileUploadLabel(rejected ? model.labels.dismiss : model.labels.remove, {
    name: file.name,
  })
}

/** Whether `file` is an image a preview can show. */
export function isFileUploadImage(file: Pick<File, 'type'>) {
  return stripParameters(file.type).startsWith('image/')
}

/** The data attributes of the Root and the parts that share its state. */
export const fileUploadStateAttributes = {
  ...fieldValidityMapping,
  documentDragging(value: boolean): Record<string, string> | null {
    return value ? { 'data-document-dragging': '' } : null
  },
  maxReached(value: boolean): Record<string, string> | null {
    return value ? { 'data-max-reached': '' } : null
  },
}

/** The data attributes of the Dropzone. */
export const fileUploadDropzoneStateAttributes = {
  ...fileUploadStateAttributes,
  dragVerdict(value: FileUploadDragVerdict | null): Record<string, string> | null {
    if (value === 'accept') {
      return { 'data-drag-accept': '' }
    }
    if (value === 'reject') {
      return { 'data-drag-reject': '' }
    }
    return null
  },
}

const HIDDEN = () => null

/** The data attributes of an Item: `data-rejected`, `data-status`, `data-disabled`, `data-readonly`. */
export const fileUploadItemStateAttributes = {
  file: HIDDEN,
  name: HIDDEN,
  size: HIDDEN,
  type: HIDDEN,
  path: HIDDEN,
  index: HIDDEN,
  errors: HIDDEN,
}
