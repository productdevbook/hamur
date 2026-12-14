import { describe, expect, it } from 'vitest'
import {
  PROMPT_INPUT_HISTORY_START,
  canPromptInputSend,
  canPromptInputStop,
  getPromptInputEnterKeyHint,
  getPromptInputHistoryAnnouncement,
  getPromptInputKeyAction,
  getPromptInputKeyHint,
  getPromptInputLabels,
  getPromptInputStatus,
  getPromptInputSubmitState,
  isPromptInputComposing,
  isPromptInputEmpty,
  resolvePromptInputKeyMode,
  stepPromptInputHistory,
} from '../src/prompt-input'
import type { PromptInputKeyInput } from '../src/prompt-input'

const keyInput = (input: Partial<PromptInputKeyInput> = {}): PromptInputKeyInput => ({
  key: 'Enter',
  shiftKey: false,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  composing: false,
  prevented: false,
  mode: 'enter',
  selectionStart: 5,
  selectionEnd: 5,
  length: 5,
  popupOpen: false,
  popupHighlighted: false,
  historyCount: 0,
  recalling: false,
  busy: false,
  canSend: true,
  canStop: false,
  stopOnEscape: false,
  ...input,
})

describe('getPromptInputKeyAction', () => {
  it.each([
    { name: 'Enter sends in enter mode', input: {}, action: 'send' },
    { name: 'Enter that cannot send only blocks', input: { canSend: false }, action: 'block' },
    { name: 'Enter breaks the line in mod-enter mode', input: { mode: 'mod-enter' }, action: null },
    { name: 'Enter breaks the line in none mode', input: { mode: 'none' }, action: null },
    { name: 'Shift+Enter breaks the line', input: { shiftKey: true }, action: null },
    { name: 'Alt+Enter is native', input: { altKey: true }, action: null },
    { name: 'Control+Enter sends in enter mode', input: { ctrlKey: true }, action: 'send' },
    {
      name: 'Command+Enter sends in mod-enter mode',
      input: { metaKey: true, mode: 'mod-enter' },
      action: 'send',
    },
    {
      name: 'Control+Enter does nothing in none mode',
      input: { ctrlKey: true, mode: 'none' },
      action: null,
    },
    { name: 'Enter while composing commits the IME', input: { composing: true }, action: null },
    { name: 'a prevented Enter is left alone', input: { prevented: true }, action: null },
    {
      name: 'Enter on a highlighted pick is the popup’s',
      input: { popupOpen: true, popupHighlighted: true },
      action: null,
    },
    {
      name: 'Enter in an open popup with no pick sends',
      input: { popupOpen: true },
      action: 'send',
    },
  ] as const)('$name', ({ input, action }) => {
    expect(getPromptInputKeyAction(keyInput(input))).toBe(action)
  })

  it.each([
    {
      name: 'ArrowUp at the start recalls',
      input: { key: 'ArrowUp', selectionStart: 0, selectionEnd: 0, historyCount: 2 },
      action: 'previous',
    },
    {
      name: 'ArrowUp with no history is native',
      input: { key: 'ArrowUp', selectionStart: 0, selectionEnd: 0 },
      action: null,
    },
    {
      name: 'ArrowUp after the start is native',
      input: { key: 'ArrowUp', selectionStart: 2, selectionEnd: 2, historyCount: 2 },
      action: null,
    },
    {
      name: 'ArrowUp with a selection is native',
      input: { key: 'ArrowUp', selectionStart: 0, selectionEnd: 3, historyCount: 2 },
      action: null,
    },
    {
      name: 'ArrowUp in an open popup is the popup’s',
      input: {
        key: 'ArrowUp',
        selectionStart: 0,
        selectionEnd: 0,
        historyCount: 2,
        popupOpen: true,
      },
      action: null,
    },
    {
      name: 'Shift+ArrowUp is native',
      input: {
        key: 'ArrowUp',
        selectionStart: 0,
        selectionEnd: 0,
        historyCount: 2,
        shiftKey: true,
      },
      action: null,
    },
    {
      name: 'ArrowDown at the end of a recall goes forward',
      input: { key: 'ArrowDown', recalling: true, historyCount: 2 },
      action: 'next',
    },
    {
      name: 'ArrowDown with no recall is native',
      input: { key: 'ArrowDown', historyCount: 2 },
      action: null,
    },
    {
      name: 'ArrowDown before the end is native',
      input: { key: 'ArrowDown', recalling: true, selectionStart: 1, selectionEnd: 1 },
      action: null,
    },
  ] as const)('$name', ({ input, action }) => {
    expect(getPromptInputKeyAction(keyInput(input))).toBe(action)
  })

  it.each([
    {
      name: 'Escape stops with stopOnEscape while busy',
      input: { stopOnEscape: true, busy: true, canStop: true },
      action: 'stop',
    },
    {
      name: 'Escape is native without stopOnEscape',
      input: { busy: true, canStop: true },
      action: null,
    },
    {
      name: 'Escape is native when there is nothing to stop',
      input: { stopOnEscape: true, busy: true },
      action: null,
    },
    {
      name: 'Escape closes an open popup first',
      input: { stopOnEscape: true, busy: true, canStop: true, popupOpen: true },
      action: null,
    },
    {
      name: 'Escape while composing cancels the conversion',
      input: { stopOnEscape: true, busy: true, canStop: true, composing: true },
      action: null,
    },
  ] as const)('$name', ({ input, action }) => {
    expect(getPromptInputKeyAction(keyInput({ key: 'Escape', ...input }))).toBe(action)
  })

  it.each([
    { name: 'isComposing', event: { key: 'Enter', isComposing: true } },
    { name: 'key code 229', event: { key: 'Enter', keyCode: 229 } },
    { name: 'the key Process', event: { key: 'Process' } },
  ])('reads composing from $name', ({ event }) => {
    expect(isPromptInputComposing(event)).toBe(true)
  })

  it('reads a plain Enter as not composing', () => {
    expect(isPromptInputComposing({ key: 'Enter', keyCode: 13 })).toBe(false)
  })
})

describe('the modes', () => {
  it.each([
    { submitMode: 'auto', coarse: false, keys: 'enter', hint: 'send' },
    { submitMode: 'auto', coarse: true, keys: 'mod-enter', hint: 'enter' },
    { submitMode: 'enter', coarse: true, keys: 'enter', hint: 'send' },
    { submitMode: 'mod-enter', coarse: false, keys: 'mod-enter', hint: 'enter' },
    { submitMode: 'none', coarse: false, keys: 'none', hint: 'enter' },
  ] as const)('$submitMode with coarse $coarse', ({ submitMode, coarse, keys, hint }) => {
    expect(resolvePromptInputKeyMode(submitMode, coarse)).toBe(keys)
    expect(getPromptInputEnterKeyHint(submitMode, coarse)).toBe(hint)
  })

  it('describes the keys per mode and platform', () => {
    expect(getPromptInputKeyHint(undefined, 'auto', false, false)).toBe(
      'Press Enter to send, Shift+Enter for a new line',
    )
    expect(getPromptInputKeyHint(undefined, 'mod-enter', false, false)).toBe(
      'Press Control+Enter to send',
    )
    expect(getPromptInputKeyHint(undefined, 'mod-enter', false, true)).toBe(
      'Press Command+Enter to send',
    )
    expect(getPromptInputKeyHint(undefined, 'auto', true, false)).toBe('')
    expect(getPromptInputKeyHint(undefined, 'none', false, false)).toBe('')
    expect(getPromptInputKeyHint({ keyHint: '' }, 'enter', false, false)).toBe('')
  })
})

describe('the state', () => {
  it('derives the status from the action when none is given', () => {
    expect(getPromptInputStatus({ status: undefined, pending: false, failed: false })).toBe('ready')
    expect(getPromptInputStatus({ status: undefined, pending: true, failed: false })).toBe(
      'submitted',
    )
    expect(getPromptInputStatus({ status: undefined, pending: false, failed: true })).toBe('error')
    expect(getPromptInputStatus({ status: 'streaming', pending: false, failed: true })).toBe(
      'streaming',
    )
  })

  it('counts whitespace as empty and a file as something to send', () => {
    expect(isPromptInputEmpty('  \n', 0)).toBe(true)
    expect(isPromptInputEmpty('', 1)).toBe(false)
    expect(isPromptInputEmpty(' hi ', 0)).toBe(false)
  })

  it.each([
    { name: 'a ready message', input: {}, can: true },
    { name: 'a disabled root', input: { disabled: true }, can: false },
    { name: 'a disabled Submit', input: { submitDisabled: true }, can: false },
    { name: 'a busy reply', input: { busy: true }, can: false },
    { name: 'an empty message', input: { empty: true }, can: false },
    { name: 'files being checked', input: { filesPending: true }, can: false },
  ])('can send $name: $can', ({ input, can }) => {
    expect(
      canPromptInputSend({
        disabled: false,
        submitDisabled: false,
        busy: false,
        empty: false,
        filesPending: false,
        ...input,
      }),
    ).toBe(can)
  })

  it('stops only a busy reply with an onStop or a running action', () => {
    const base = { disabled: false, busy: true, onStop: false, pending: false }
    expect(canPromptInputStop(base)).toBe(false)
    expect(canPromptInputStop({ ...base, onStop: true })).toBe(true)
    expect(canPromptInputStop({ ...base, pending: true })).toBe(true)
    expect(canPromptInputStop({ ...base, onStop: true, busy: false })).toBe(false)
  })

  it('makes the Submit a stop while busy', () => {
    expect(getPromptInputSubmitState(false, true, false)).toEqual({
      action: 'send',
      available: true,
    })
    expect(getPromptInputSubmitState(true, false, true)).toEqual({
      action: 'stop',
      available: true,
    })
    expect(getPromptInputSubmitState(true, true, false)).toEqual({
      action: 'stop',
      available: false,
    })
  })

  it('merges the labels, ignoring an undefined override', () => {
    const labels = getPromptInputLabels({ send: 'Ask', stop: undefined })
    expect(labels.send).toBe('Ask')
    expect(labels.stop).toBe('Stop response')
  })
})

describe('stepPromptInputHistory', () => {
  const history = ['first', 'second', 'third']

  it('saves the draft, walks back to the oldest, then forward to the draft', () => {
    let cursor = PROMPT_INPUT_HISTORY_START
    const back = stepPromptInputHistory(history, cursor, 'previous', 'draft')!
    expect(back.text).toBe('third')
    expect(back.position).toEqual({ index: 1, count: 3 })
    cursor = back.cursor
    cursor = stepPromptInputHistory(history, cursor, 'previous', 'third')!.cursor
    const oldest = stepPromptInputHistory(history, cursor, 'previous', 'second')!
    expect(oldest.text).toBe('first')
    expect(stepPromptInputHistory(history, oldest.cursor, 'previous', 'first')).toBeNull()
    cursor = oldest.cursor
    cursor = stepPromptInputHistory(history, cursor, 'next', 'first')!.cursor
    cursor = stepPromptInputHistory(history, cursor, 'next', 'second')!.cursor
    const draft = stepPromptInputHistory(history, cursor, 'next', 'third')!
    expect(draft.text).toBe('draft')
    expect(draft.position).toBeNull()
    expect(draft.cursor).toBe(PROMPT_INPUT_HISTORY_START)
  })

  it('does nothing forward from the draft or with no history', () => {
    expect(stepPromptInputHistory(history, PROMPT_INPUT_HISTORY_START, 'next', 'x')).toBeNull()
    expect(stepPromptInputHistory([], PROMPT_INPUT_HISTORY_START, 'previous', 'x')).toBeNull()
  })

  it('announces the position and the draft', () => {
    expect(getPromptInputHistoryAnnouncement(undefined, { index: 1, count: 3 })).toBe(
      'Earlier message 1 of 3',
    )
    expect(getPromptInputHistoryAnnouncement(undefined, null)).toBe('Draft restored')
  })
})
