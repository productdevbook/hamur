import { describe, expect, it } from 'vitest'
import {
  DEFAULT_FILE_UPLOAD_LABELS,
  areFileUploadFilesEqual,
  formatFileSize,
  formatFileUploadLabel,
  getFileKey,
  getFileUploadAnnouncement,
  getFileUploadCandidates,
  getFileUploadCustomErrors,
  getFileUploadDragVerdict,
  getFileUploadErrorText,
  getFileUploadId,
  getFileUploadItemState,
  getFileUploadLabels,
  getFileUploadModel,
  getFileUploadPath,
  getFileUploadRemoveLabel,
  getFileUploadRoom,
  isFileAccepted,
  isFileUploadDirty,
  isFileUploadFilled,
  isFileUploadImage,
  parseFileUploadAccept,
  removeFileUploadFile,
  removeFileUploadRejection,
  resolveFileUploadAdd,
  setFileUploadPath,
} from '../src/file-upload'
import type { FileUploadError, FileUploadRules } from '../src/file-upload'
import { REASONS } from '../src/events'

function file(name: string, { type = '', size = 10, lastModified = 1 } = {}) {
  return new File([new Uint8Array(size)], name, { type, lastModified })
}

function rules(overrides: Partial<FileUploadRules> = {}): FileUploadRules {
  return { multiple: false, labels: DEFAULT_FILE_UPLOAD_LABELS, locale: 'en-US', ...overrides }
}

const codes = (errors: readonly FileUploadError[]) => errors.map((error) => error.code)

function formatted(amount: number, unit: string, locale: string) {
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit,
    unitDisplay: 'short',
    maximumSignificantDigits: 3,
  }).format(amount)
}

describe('isFileAccepted', () => {
  it.each([
    {
      name: 'an exact MIME type',
      accept: 'application/pdf',
      type: 'application/pdf',
      expected: true,
    },
    {
      name: 'an upper-case token',
      accept: 'APPLICATION/PDF',
      type: 'application/pdf',
      expected: true,
    },
    {
      name: 'an upper-case type',
      accept: 'application/pdf',
      type: 'Application/PDF',
      expected: true,
    },
    {
      name: 'a type with parameters',
      accept: 'text/plain',
      type: 'text/plain;charset=utf-8',
      expected: true,
    },
    {
      name: 'a token with parameters',
      accept: 'text/plain; charset=utf-8',
      type: 'text/plain',
      expected: true,
    },
    { name: 'an image/* wildcard', accept: 'image/*', type: 'image/png', expected: true },
    { name: 'a wildcard of any type', accept: 'font/*', type: 'font/woff2', expected: true },
    { name: 'another MIME type', accept: 'application/pdf', type: 'image/png', expected: false },
    { name: 'another wildcard', accept: 'video/*', type: 'image/png', expected: false },
    {
      name: 'an empty type and a MIME token',
      accept: 'application/pdf',
      type: '',
      expected: false,
    },
    { name: 'an empty type and a wildcard', accept: 'image/*', type: '', expected: false },
    {
      name: 'a token list with spaces',
      accept: ' image/png , application/pdf ',
      type: 'application/pdf',
      expected: true,
    },
  ])('matches $name: $expected', ({ accept, type, expected }) => {
    expect(isFileAccepted({ name: 'file.bin', type }, accept)).toBe(expected)
  })

  it.each([
    { name: 'report.pdf', accept: '.pdf', expected: true },
    { name: 'REPORT.PDF', accept: '.pdf', expected: true },
    { name: 'report.pdf', accept: '.PDF', expected: true },
    { name: 'archive.tar.gz', accept: '.gz', expected: true },
    { name: 'archive.tar.gz', accept: '.tar.gz', expected: true },
    { name: 'notes.txt', accept: '.pdf,.doc', expected: false },
    { name: 'pdf', accept: '.pdf', expected: false },
  ])('matches $name against the extension $accept: $expected', ({ name, accept, expected }) => {
    expect(isFileAccepted({ name, type: '' }, accept)).toBe(expected)
  })

  it.each([
    { name: 'undefined', accept: undefined },
    { name: 'null', accept: null },
    { name: 'empty', accept: '' },
    { name: 'commas only', accept: ' , ,' },
  ])('accepts every file with an $name accept', ({ accept }) => {
    expect(isFileAccepted({ name: 'a', type: '' }, accept)).toBe(true)
    expect(isFileAccepted({ name: 'a.exe', type: 'application/x-msdownload' }, accept)).toBe(true)
  })

  it('parses the tokens into extensions, wildcards and types', () => {
    expect(parseFileUploadAccept('.PDF, image/*, Text/Plain;charset=utf-8')).toEqual({
      extensions: ['.pdf'],
      wildcards: ['image'],
      types: ['text/plain'],
      any: false,
    })
  })
})

describe('getFileKey', () => {
  it('differs by name, size, type, lastModified and path', () => {
    const base = file('a.pdf', { type: 'application/pdf' })
    const key = getFileKey(base)
    expect(getFileKey(file('a.pdf', { type: 'application/pdf' }))).toBe(key)
    expect(getFileKey(file('b.pdf', { type: 'application/pdf' }))).not.toBe(key)
    expect(getFileKey(file('a.pdf', { type: 'application/pdf', size: 11 }))).not.toBe(key)
    expect(getFileKey(file('a.pdf', { type: 'text/plain' }))).not.toBe(key)
    expect(getFileKey(file('a.pdf', { type: 'application/pdf', lastModified: 2 }))).not.toBe(key)
    const inFolder = file('a.pdf', { type: 'application/pdf' })
    setFileUploadPath(inFolder, 'docs/a.pdf')
    expect(getFileUploadPath(inFolder)).toBe('docs/a.pdf')
    expect(getFileKey(inFolder)).not.toBe(key)
  })

  it('reads webkitRelativePath when no folder path was recorded', () => {
    const picked = file('a.pdf')
    Object.defineProperty(picked, 'webkitRelativePath', { value: 'folder/a.pdf' })
    expect(getFileUploadPath(picked)).toBe('folder/a.pdf')
    expect(getFileUploadPath(file('b.pdf'))).toBe('')
  })

  it('gives every file one stable id', () => {
    const a = file('a.pdf')
    const b = file('a.pdf')
    expect(getFileUploadId(a)).toBe(getFileUploadId(a))
    expect(getFileUploadId(a)).not.toBe(getFileUploadId(b))
  })
})

describe('resolveFileUploadAdd', () => {
  describe('without multiple', () => {
    it('replaces the file with the one incoming file', () => {
      const a = file('a.pdf')
      const b = file('b.pdf')
      expect(resolveFileUploadAdd([a], [b], rules())).toEqual({
        value: [b],
        added: [b],
        removed: [a],
        rejected: [],
      })
    })

    it('adds the one incoming file to an empty value', () => {
      const a = file('a.pdf')
      expect(resolveFileUploadAdd([], [a], rules())).toEqual({
        value: [a],
        added: [a],
        removed: [],
        rejected: [],
      })
    })

    it('changes nothing when the same file is picked again', () => {
      const a = file('a.pdf')
      const value = [a]
      const result = resolveFileUploadAdd(value, [file('a.pdf')], rules())
      expect(result.value).toBe(value)
      expect(result.added).toEqual([])
      expect(result.rejected).toEqual([])
    })

    it.each([2, 3, 4])(
      'rejects all of %i passing files too-many-files and keeps the value',
      (count) => {
        const a = file('a.pdf')
        const value = [a]
        const incoming = Array.from({ length: count }, (_, index) => file(`${index}.pdf`))
        const result = resolveFileUploadAdd(value, incoming, rules({ maxFiles: 5 }))
        expect(result.value).toBe(value)
        expect(result.added).toEqual([])
        expect(result.rejected.map((rejection) => rejection.file)).toEqual(incoming)
        for (const rejection of result.rejected) {
          expect(rejection.errors).toEqual([
            { code: 'too-many-files', message: 'You can add only one file' },
          ])
        }
      },
    )

    it('replaces the value with the one passing file of a batch', () => {
      const good = file('photo.png', { type: 'image/png' })
      const bad = file('notes.txt', { type: 'text/plain' })
      const result = resolveFileUploadAdd(
        [file('a.png')],
        [bad, good],
        rules({ accept: 'image/*' }),
      )
      expect(result.value).toEqual([good])
      expect(result.rejected.map((rejection) => rejection.file)).toEqual([bad])
      expect(codes(result.rejected[0].errors)).toEqual(['file-invalid-type'])
    })
  })

  describe('with multiple', () => {
    it.each(
      [0, 1, 2, 3].flatMap((maxFiles) =>
        [0, 1, 2, 3, 4].flatMap((held) =>
          held > maxFiles ? [] : [0, 1, 2, 3, 4].map((count) => ({ maxFiles, held, count })),
        ),
      ),
    )(
      'with maxFiles $maxFiles, $held held and $count incoming, fills the room in order',
      ({ maxFiles, held, count }) => {
        const value = Array.from({ length: held }, (_, index) => file(`held-${index}.pdf`))
        const incoming = Array.from({ length: count }, (_, index) => file(`new-${index}.pdf`))
        const result = resolveFileUploadAdd(value, incoming, rules({ multiple: true, maxFiles }))
        const room = maxFiles - held
        expect(result.added).toEqual(incoming.slice(0, room))
        expect(result.value).toEqual([...value, ...incoming.slice(0, room)])
        expect(result.rejected.map((rejection) => rejection.file)).toEqual(incoming.slice(room))
        for (const rejection of result.rejected) {
          expect(codes(rejection.errors)).toEqual(['too-many-files'])
        }
        if (result.added.length === 0) {
          expect(result.value).toBe(value)
        }
      },
    )

    it('appends without a limit when maxFiles is not given', () => {
      const value = [file('a.pdf')]
      const incoming = Array.from({ length: 50 }, (_, index) => file(`${index}.pdf`))
      const result = resolveFileUploadAdd(value, incoming, rules({ multiple: true }))
      expect(result.value).toHaveLength(51)
      expect(result.rejected).toEqual([])
    })

    it('says the limit in the too-many-files message, singular for one', () => {
      const many = resolveFileUploadAdd(
        [],
        [file('a'), file('b'), file('c')],
        rules({ multiple: true, maxFiles: 2 }),
      )
      expect(many.rejected[0].errors[0].message).toBe('You can add up to 2 files')
      const one = resolveFileUploadAdd(
        [],
        [file('a'), file('b')],
        rules({ multiple: true, maxFiles: 1 }),
      )
      expect(one.rejected[0].errors[0].message).toBe('You can add only one file')
    })

    it('counts only the files that pass the other checks against the room', () => {
      const bad = file('notes.txt', { type: 'text/plain' })
      const a = file('a.png', { type: 'image/png' })
      const b = file('b.png', { type: 'image/png' })
      const result = resolveFileUploadAdd(
        [],
        [bad, a, b],
        rules({ multiple: true, maxFiles: 2, accept: 'image/*' }),
      )
      expect(result.added).toEqual([a, b])
      expect(result.rejected.map((rejection) => rejection.file)).toEqual([bad])
    })
  })

  describe('the checks', () => {
    it('rejects a duplicate of a file in the value', () => {
      const value = [file('a.pdf')]
      const result = resolveFileUploadAdd(value, [file('a.pdf')], rules({ multiple: true }))
      expect(result.value).toBe(value)
      expect(result.rejected[0].errors).toEqual([
        { code: 'duplicate', message: 'File already added' },
      ])
    })

    it('rejects the second copy of a file within one batch, with or without multiple', () => {
      const first = file('a.pdf')
      const second = file('a.pdf')
      const multiple = resolveFileUploadAdd([], [first, second], rules({ multiple: true }))
      expect(multiple.added).toEqual([first])
      expect(multiple.rejected.map((rejection) => rejection.file)).toEqual([second])
      expect(codes(multiple.rejected[0].errors)).toEqual(['duplicate'])
      const single = resolveFileUploadAdd([], [first, second], rules())
      expect(single.added).toEqual([first])
      expect(codes(single.rejected[0].errors)).toEqual(['duplicate'])
    })

    it.each([
      {
        name: 'file-invalid-type',
        options: { accept: 'image/*' },
        input: file('a.pdf', { type: 'application/pdf' }),
        message: 'File type not accepted',
      },
      {
        name: 'file-too-large',
        options: { maxSize: 5 },
        input: file('a.pdf', { size: 6 }),
        message: 'File must be smaller than 5 byte',
      },
      {
        name: 'file-too-small',
        options: { minSize: 5 },
        input: file('a.pdf', { size: 4 }),
        message: 'File must be at least 5 byte',
      },
    ])('rejects $name alone, with its message', ({ name, options, input, message }) => {
      const value = [file('held.pdf')]
      const result = resolveFileUploadAdd(value, [input], rules({ multiple: true, ...options }))
      expect(result.value).toBe(value)
      expect(result.rejected).toEqual([{ file: input, errors: [{ code: name, message }] }])
    })

    it('keeps the bounds inclusive', () => {
      const atMax = file('a', { size: 5 })
      const atMin = file('b', { size: 2 })
      const result = resolveFileUploadAdd(
        [],
        [atMax, atMin],
        rules({ multiple: true, maxSize: 5, minSize: 2 }),
      )
      expect(result.added).toEqual([atMax, atMin])
    })

    it('collects the duplicate and every failed built-in check in order', () => {
      const held = file('a.pdf', { type: 'application/pdf', size: 6 })
      const again = file('a.pdf', { type: 'application/pdf', size: 6 })
      const result = resolveFileUploadAdd(
        [held],
        [again],
        rules({ multiple: true, accept: 'image/*', maxSize: 5 }),
      )
      expect(codes(result.rejected[0].errors)).toEqual([
        'duplicate',
        'file-invalid-type',
        'file-too-large',
      ])
      const both = resolveFileUploadAdd(
        [],
        [file('b', { size: 1 })],
        rules({ accept: '.pdf', minSize: 2 }),
      )
      expect(codes(both.rejected[0].errors)).toEqual(['file-invalid-type', 'file-too-small'])
    })

    it('adds the custom errors only to files that pass the built-in checks', () => {
      const good = file('a.png', { type: 'image/png' })
      const bad = file('b.pdf', { type: 'application/pdf' })
      const customErrors = new Map([
        [good, getFileUploadCustomErrors('Too dark')],
        [bad, getFileUploadCustomErrors('Ignored')],
      ])
      const result = resolveFileUploadAdd([], [good, bad], {
        ...rules({ multiple: true, accept: 'image/*' }),
        customErrors,
      })
      expect(result.rejected).toEqual([
        { file: good, errors: [{ code: 'custom', message: 'Too dark' }] },
        { file: bad, errors: [{ code: 'file-invalid-type', message: 'File type not accepted' }] },
      ])
    })

    it('checks the room after the type: a wrong type does not take the room', () => {
      const bad = file('a.pdf', { type: 'application/pdf' })
      const good = file('b.png', { type: 'image/png' })
      const result = resolveFileUploadAdd(
        [],
        [bad, good],
        rules({ multiple: true, maxFiles: 1, accept: 'image/*' }),
      )
      expect(result.added).toEqual([good])
      expect(codes(result.rejected[0].errors)).toEqual(['file-invalid-type'])
    })

    it('formats the size limits with the locale', () => {
      const result = resolveFileUploadAdd(
        [],
        [file('a', { size: 3_000_000 })],
        rules({ maxSize: 2_500_000, locale: 'de-DE' }),
      )
      expect(result.rejected[0].errors[0].message).toBe(
        `File must be smaller than ${formatted(2.5, 'megabyte', 'de-DE')}`,
      )
    })
  })

  it('lists the candidates validate is asked about: those that pass the other checks', () => {
    const held = file('a.png', { type: 'image/png' })
    const again = file('a.png', { type: 'image/png' })
    const good = file('b.png', { type: 'image/png' })
    const bad = file('c.pdf', { type: 'application/pdf' })
    expect(
      getFileUploadCandidates(
        [held],
        [again, good, bad],
        rules({ multiple: true, accept: 'image/*' }),
      ),
    ).toEqual([good])
  })

  it('reads a validate result: null accepts, a message or messages reject with custom', () => {
    expect(getFileUploadCustomErrors(null)).toEqual([])
    expect(getFileUploadCustomErrors(undefined)).toEqual([])
    expect(getFileUploadCustomErrors('No')).toEqual([{ code: 'custom', message: 'No' }])
    expect(codes(getFileUploadCustomErrors(['One', 'Two']))).toEqual(['custom', 'custom'])
  })
})

describe('removal', () => {
  it('removes by identity, so two files with one name stay apart', () => {
    const a = file('same.pdf')
    const b = file('same.pdf')
    expect(removeFileUploadFile([a, b], b)).toEqual([a])
    expect(removeFileUploadFile([a, b], b)[0]).toBe(a)
  })

  it('dismisses one rejection', () => {
    const a = file('a')
    const b = file('b')
    const rejections = [
      { file: a, errors: [] },
      { file: b, errors: [] },
    ]
    expect(removeFileUploadRejection(rejections, a)).toEqual([{ file: b, errors: [] }])
  })
})

describe('getFileUploadRoom', () => {
  it.each([
    { name: 'one without multiple', value: 3, multiple: false, maxFiles: 2, expected: 1 },
    { name: 'no limit', value: 3, multiple: true, maxFiles: undefined, expected: Infinity },
    { name: 'the rest of maxFiles', value: 1, multiple: true, maxFiles: 3, expected: 2 },
    { name: 'none at maxFiles', value: 3, multiple: true, maxFiles: 3, expected: 0 },
    { name: 'none over maxFiles', value: 4, multiple: true, maxFiles: 3, expected: 0 },
  ])('is $name', ({ value, multiple, maxFiles, expected }) => {
    const files = Array.from({ length: value }, (_, index) => file(String(index)))
    expect(getFileUploadRoom(files, { multiple, maxFiles })).toBe(expected)
  })
})

const item = (type: string, kind = 'file') => ({ kind, type })

describe('getFileUploadDragVerdict', () => {
  it.each([
    {
      name: 'no items (Safari)',
      items: [],
      accept: 'image/*',
      multiple: true,
      room: 5,
      expected: 'unknown',
    },
    {
      name: 'no file item',
      items: [item('text/plain', 'string')],
      accept: undefined,
      multiple: true,
      room: 5,
      expected: 'reject',
    },
    {
      name: 'two files without multiple',
      items: [item('image/png'), item('image/png')],
      accept: 'image/*',
      multiple: false,
      room: 1,
      expected: 'reject',
    },
    {
      name: 'no room left',
      items: [item('image/png')],
      accept: 'image/*',
      multiple: true,
      room: 0,
      expected: 'reject',
    },
    {
      name: 'a non-matching MIME type',
      items: [item('application/pdf')],
      accept: 'image/*',
      multiple: true,
      room: 5,
      expected: 'reject',
    },
    {
      name: 'every type non-matching',
      items: [item('application/pdf'), item('text/plain')],
      accept: 'image/*,video/*',
      multiple: true,
      room: 5,
      expected: 'reject',
    },
    {
      name: 'a matching MIME type',
      items: [item('image/png')],
      accept: 'image/*',
      multiple: true,
      room: 5,
      expected: 'accept',
    },
    {
      name: 'an exact MIME match',
      items: [item('application/pdf')],
      accept: 'application/pdf',
      multiple: false,
      room: 1,
      expected: 'accept',
    },
    {
      name: 'any file without accept',
      items: [item('')],
      accept: undefined,
      multiple: false,
      room: 1,
      expected: 'accept',
    },
    {
      name: 'an empty type',
      items: [item('')],
      accept: 'image/*',
      multiple: true,
      room: 5,
      expected: 'unknown',
    },
    {
      name: 'extension tokens only',
      items: [item('application/pdf')],
      accept: '.pdf',
      multiple: true,
      room: 5,
      expected: 'unknown',
    },
    {
      name: 'a non-matching type with an extension token',
      items: [item('text/plain')],
      accept: 'image/*,.md',
      multiple: true,
      room: 5,
      expected: 'unknown',
    },
    {
      name: 'one matching and one not',
      items: [item('image/png'), item('application/pdf')],
      accept: 'image/*',
      multiple: true,
      room: 5,
      expected: 'unknown',
    },
    {
      name: 'more files than room left',
      items: [item('image/png'), item('image/png')],
      accept: 'image/*',
      multiple: true,
      room: 1,
      expected: 'accept',
    },
  ] as const)('is $expected for $name', ({ items, accept, multiple, room, expected }) => {
    expect(getFileUploadDragVerdict({ items, accept, multiple, room })).toBe(expected)
  })
})

describe('formatFileSize', () => {
  it.each(['en-US', 'de-DE'])('formats sizes in decimal steps in %s', (locale) => {
    expect(formatFileSize(0, locale)).toBe(formatted(0, 'byte', locale))
    expect(formatFileSize(999, locale)).toBe(formatted(999, 'byte', locale))
    expect(formatFileSize(1000, locale)).toBe(formatted(1, 'kilobyte', locale))
    expect(formatFileSize(1234.5, locale)).toBe(formatted(1.2345, 'kilobyte', locale))
    expect(formatFileSize(1_234_567, locale)).toBe(formatted(1.234567, 'megabyte', locale))
    expect(formatFileSize(10 ** 6, locale)).toBe(formatted(1, 'megabyte', locale))
    expect(formatFileSize(10 ** 9, locale)).toBe(formatted(1, 'gigabyte', locale))
    expect(formatFileSize(10 ** 12, locale)).toBe(formatted(1, 'terabyte', locale))
    expect(formatFileSize(10 ** 15, locale)).toBe(formatted(1, 'petabyte', locale))
    expect(formatFileSize(10 ** 18, locale)).toBe(formatted(1000, 'petabyte', locale))
  })

  it('reads "1.23 MB" for 1 234 567 bytes and "2,5 MB" for 2.5 MB in German', () => {
    expect(formatFileSize(1_234_567, 'en-US')).toBe('1.23 MB')
    expect(formatFileSize(2_500_000, 'de-DE')).toBe('2,5 MB')
  })

  it('moves to the next unit when the value rounds to 1000', () => {
    expect(formatFileSize(999_999, 'en-US')).toBe(formatted(1, 'megabyte', 'en-US'))
    expect(formatFileSize(999_499, 'en-US')).toBe(formatted(999, 'kilobyte', 'en-US'))
  })

  it('formats a size that is not a positive number as zero', () => {
    expect(formatFileSize(-5, 'en-US')).toBe(formatted(0, 'byte', 'en-US'))
    expect(formatFileSize(Number.NaN, 'en-US')).toBe(formatted(0, 'byte', 'en-US'))
  })
})

describe('texts', () => {
  it('merges the overrides and ignores undefined ones', () => {
    const labels = getFileUploadLabels({ remove: 'Delete {name}', clear: undefined })
    expect(labels.remove).toBe('Delete {name}')
    expect(labels.clear).toBe(DEFAULT_FILE_UPLOAD_LABELS.clear)
  })

  it('replaces the placeholders and leaves unknown ones', () => {
    expect(formatFileUploadLabel('{name} and {other}', { name: 'a.pdf' })).toBe('a.pdf and {other}')
  })

  it('names the remove buttons of both lists', () => {
    const model = getFileUploadModel({
      value: [],
      multiple: false,
      disabled: false,
      readOnly: false,
      required: false,
    })
    expect(getFileUploadRemoveLabel(model, file('a.pdf'), false)).toBe('Remove a.pdf')
    expect(getFileUploadRemoveLabel(model, file('a.pdf'), true)).toBe('Dismiss a.pdf')
  })

  it('joins the messages of a rejection', () => {
    expect(
      getFileUploadErrorText([
        { code: 'file-invalid-type', message: 'File type not accepted' },
        { code: 'file-too-large', message: 'File must be smaller than 5 byte' },
      ]),
    ).toBe('File type not accepted. File must be smaller than 5 byte')
  })

  describe('getFileUploadAnnouncement', () => {
    const labels = DEFAULT_FILE_UPLOAD_LABELS
    const a = file('a.pdf')
    const b = file('b.pdf')
    const rejection = {
      file: file('photo.heic'),
      errors: [{ code: 'file-invalid-type' as const, message: 'File type not accepted' }],
    }

    it.each([
      { name: 'one added', options: { added: [a] }, expected: 'a.pdf added' },
      { name: 'two added', options: { added: [a, b] }, expected: '2 files added' },
      { name: 'one removed', options: { removed: [a] }, expected: 'a.pdf removed' },
      {
        name: 'a clear',
        options: { cleared: true, removed: [a, b] },
        expected: 'All files removed',
      },
      {
        name: 'one rejected',
        options: { rejected: [rejection] },
        expected: 'photo.heic was not added: File type not accepted',
      },
      {
        name: 'two rejected',
        options: { rejected: [rejection, rejection] },
        expected: '2 files were not added',
      },
      {
        name: 'added then rejected',
        options: { added: [a, b], rejected: [rejection] },
        expected: '2 files added. photo.heic was not added: File type not accepted',
      },
      { name: 'a replacement', options: { added: [b], removed: [a] }, expected: 'b.pdf added' },
      { name: 'nothing', options: {}, expected: '' },
    ])('says $name', ({ options, expected }) => {
      expect(getFileUploadAnnouncement({ ...options, labels, locale: 'en-US' })).toBe(expected)
    })

    it('leaves out an empty text', () => {
      const silent = getFileUploadLabels({ addedOne: '' })
      expect(getFileUploadAnnouncement({ added: [a], rejected: [rejection], labels: silent })).toBe(
        'photo.heic was not added: File type not accepted',
      )
    })
  })
})

describe('Field', () => {
  it('is dirty when the files differ from the initial ones by identity or order', () => {
    const a = file('a')
    const b = file('b')
    expect(isFileUploadDirty([a, b], [a, b])).toBe(false)
    expect(isFileUploadDirty([b, a], [a, b])).toBe(true)
    expect(isFileUploadDirty([a, file('b')], [a, b])).toBe(true)
    expect(isFileUploadDirty([a], [a, b])).toBe(true)
    expect(isFileUploadDirty([], undefined)).toBe(false)
    expect(isFileUploadDirty([a], undefined)).toBe(true)
  })

  it('is filled with a file', () => {
    expect(isFileUploadFilled([])).toBe(false)
    expect(isFileUploadFilled(null)).toBe(false)
    expect(isFileUploadFilled([file('a')])).toBe(true)
  })

  it('compares two lists of files', () => {
    const a = file('a')
    expect(areFileUploadFilesEqual([a], [a])).toBe(true)
    expect(areFileUploadFilesEqual([a], [file('a')])).toBe(false)
    expect(areFileUploadFilesEqual(null, [])).toBe(true)
  })
})

describe('getFileUploadModel', () => {
  const base = { multiple: true, disabled: false, readOnly: false, required: false }

  it('marks maxReached with multiple at maxFiles, and overLimit past it', () => {
    const files = [file('a'), file('b')]
    expect(getFileUploadModel({ ...base, value: files, maxFiles: 2 }).maxReached).toBe(true)
    expect(getFileUploadModel({ ...base, value: files, maxFiles: 3 }).maxReached).toBe(false)
    expect(getFileUploadModel({ ...base, value: files }).maxReached).toBe(false)
    expect(getFileUploadModel({ ...base, value: files, maxFiles: 1 }).overLimit).toBe(true)
    expect(getFileUploadModel({ ...base, multiple: false, value: files }).overLimit).toBe(true)
    expect(getFileUploadModel({ ...base, multiple: false, value: [file('a')] }).maxReached).toBe(
      false,
    )
  })

  it('is locked when disabled or read-only', () => {
    expect(getFileUploadModel({ ...base, value: [] }).locked).toBe(false)
    expect(getFileUploadModel({ ...base, value: [], disabled: true }).locked).toBe(true)
    expect(getFileUploadModel({ ...base, value: [], readOnly: true }).locked).toBe(true)
  })

  it('gives an item its index, path and errors', () => {
    const a = file('a.png', { type: 'image/png' })
    const b = file('b.pdf', { type: 'application/pdf' })
    const errors = [{ code: 'custom' as const, message: 'No' }]
    const model = getFileUploadModel({ ...base, value: [a], rejections: [{ file: b, errors }] })
    expect(getFileUploadItemState(model, a, false)).toMatchObject({
      index: 0,
      rejected: false,
      errors: [],
      name: 'a.png',
      type: 'image/png',
      path: '',
    })
    expect(getFileUploadItemState(model, b, true)).toMatchObject({
      index: 0,
      rejected: true,
      errors,
    })
  })

  it('tells an image from other files', () => {
    expect(isFileUploadImage({ type: 'image/png' })).toBe(true)
    expect(isFileUploadImage({ type: 'Image/SVG+XML' })).toBe(true)
    expect(isFileUploadImage({ type: 'application/pdf' })).toBe(false)
    expect(isFileUploadImage({ type: '' })).toBe(false)
  })
})

describe('reasons and defaults', () => {
  it('has the new reasons drop and item-remove-press', () => {
    expect(REASONS.drop).toBe('drop')
    expect(REASONS.itemRemovePress).toBe('item-remove-press')
  })
})
