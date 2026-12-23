import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SAVE_BAR_LABELS,
  SAVE_BAR_INITIAL_STATE,
  areSaveBarValuesEqual,
  getSaveBarLabels,
  getSaveBarStatus,
  getSaveBarValues,
  isSaveBarShown,
  mergeSaveBarValues,
  reduceSaveBar,
} from '../src/save-bar'
import type { SaveBarEvent, SaveBarFile } from '../src/save-bar'

type Entries = [string, string | SaveBarFile][]

const file = (name: string, size: number, lastModified = 1): SaveBarFile => ({
  name,
  size,
  lastModified,
})
const isEqual = (a: Entries, b: Entries) =>
  areSaveBarValuesEqual(getSaveBarValues(a), getSaveBarValues(b))

describe('the comparison of values', () => {
  it.each<{ name: string; a: Entries; b: Entries; equal: boolean }>([
    { name: 'the same text', a: [['x', '1']], b: [['x', '1']], equal: true },
    { name: 'another text', a: [['x', '1']], b: [['x', '2']], equal: false },
    {
      name: 'the same names in another order',
      a: [
        ['x', '1'],
        ['y', '2'],
      ],
      b: [
        ['y', '2'],
        ['x', '1'],
      ],
      equal: true,
    },
    { name: 'a checkbox that was unchecked', a: [['x', 'on']], b: [], equal: false },
    { name: 'a checkbox that was checked', a: [], b: [['x', 'on']], equal: false },
    {
      name: 'one more value of a name',
      a: [['x', '1']],
      b: [
        ['x', '1'],
        ['x', '2'],
      ],
      equal: false,
    },
    {
      name: 'the values of a name in another order',
      a: [
        ['x', '1'],
        ['x', '2'],
      ],
      b: [
        ['x', '2'],
        ['x', '1'],
      ],
      equal: false,
    },
    { name: 'the same file', a: [['f', file('a', 1)]], b: [['f', file('a', 1)]], equal: true },
    { name: 'a larger file', a: [['f', file('a', 1)]], b: [['f', file('a', 2)]], equal: false },
    { name: 'a newer file', a: [['f', file('a', 1)]], b: [['f', file('a', 1, 2)]], equal: false },
    {
      name: 'an empty file input, whose file is made anew each time',
      a: [['f', file('', 0, 1)]],
      b: [['f', file('', 0, 2)]],
      equal: true,
    },
  ])('$name: $equal', ({ a, b, equal }) => {
    expect(isEqual(a, b)).toBe(equal)
    expect(isEqual(b, a)).toBe(equal)
  })

  it('merges the values of the forms, the later one last', () => {
    expect(mergeSaveBarValues([{ a: 1, b: 1 }, { b: 2 }])).toEqual({ a: 1, b: 2 })
    expect(mergeSaveBarValues([])).toEqual({})
  })
})

describe('the state', () => {
  const run = (...events: SaveBarEvent[]) => events.reduce(reduceSaveBar, SAVE_BAR_INITIAL_STATE)
  const dirty = { type: 'check', dirty: true } as const
  const clean = { type: 'check', dirty: false } as const

  it('is shown while dirty or pending', () => {
    expect(isSaveBarShown(SAVE_BAR_INITIAL_STATE)).toBe(false)
    expect(isSaveBarShown(run(dirty))).toBe(true)
    expect(isSaveBarShown(run(dirty, { type: 'save' }, clean))).toBe(true)
    expect(
      isSaveBarShown(run(dirty, { type: 'save' }, clean, { type: 'settle', failed: false })),
    ).toBe(false)
  })

  it.each<{ type: 'change' | 'discard' | 'save' }>([
    { type: 'change' },
    { type: 'discard' },
    { type: 'save' },
  ])('keeps a failure until $type', (event) => {
    const failed = run(dirty, { type: 'save' }, { type: 'settle', failed: true })
    expect(failed).toEqual({ dirty: true, pending: false, failed: true })
    expect(reduceSaveBar(failed, dirty)).toBe(failed)
    expect(reduceSaveBar(failed, event).failed).toBe(false)
  })

  it('fails without a run for an invalid field', () => {
    expect(run(dirty, { type: 'invalid' })).toEqual({ dirty: true, pending: false, failed: true })
  })
})

describe('getSaveBarStatus', () => {
  const at = (dirty: boolean, pending = false, failed = false) => ({ dirty, pending, failed })

  it.each([
    { name: 'a first change', from: at(false), to: at(true), saved: false, text: 'dirty' },
    { name: 'a change taken back', from: at(true), to: at(false), saved: false, text: null },
    { name: 'a second change', from: at(true), to: at(true), saved: false, text: null },
    { name: 'a save', from: at(true), to: at(true, true), saved: false, text: 'saving' },
    {
      name: 'an edit while saving',
      from: at(false, true),
      to: at(true, true),
      saved: false,
      text: null,
    },
    { name: 'saved', from: at(true, true), to: at(false), saved: true, text: 'saved' },
    {
      name: 'saved with a new edit',
      from: at(true, true),
      to: at(true),
      saved: true,
      text: 'saved',
    },
    {
      name: 'a failure',
      from: at(true, true),
      to: at(true, false, true),
      saved: false,
      text: 'failed',
    },
    {
      name: 'a failure that stays',
      from: at(true, false, true),
      to: at(true, false, true),
      saved: false,
      text: null,
    },
  ])('$name: $text', ({ from, to, saved, text }) => {
    expect(getSaveBarStatus(from, to, saved)).toBe(text)
  })
})

describe('getSaveBarLabels', () => {
  it('keeps the default of an undefined text and takes an empty one', () => {
    expect(getSaveBarLabels(undefined)).toEqual(DEFAULT_SAVE_BAR_LABELS)
    expect(getSaveBarLabels({ saved: undefined, dirty: '' })).toEqual({
      ...DEFAULT_SAVE_BAR_LABELS,
      dirty: '',
    })
  })
})
