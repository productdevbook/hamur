import * as React from 'react'
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { act, screen, waitFor } from '@mui/internal-test-utils'
import { createRenderer, isJSDOM, waitForPositioned } from '#test-utils'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { afterReset, cancelledReset } from '../neutral/formReset'
import {
  Async,
  Basic,
  Controlled,
  InField,
  MentionInput,
  PEOPLE,
  Server,
  SingleLine,
  Triggers,
  announced,
  button,
  caretAtEnd,
  compositionEnd,
  compositionStart,
  deleteBackward,
  edit,
  focus,
  frames,
  highlighted,
  input,
  isOpen,
  item,
  lastCall,
  listbox,
  moveCaret,
  options,
  popup,
  ported,
  positioner,
  pressKey,
  queryListbox,
  reasons,
  region,
  renderedAttributeNames,
  settle,
  stubExecCommand,
  tick,
  type,
  values,
  watchInputTypes,
  watchRegion,
  wrapper,
} from './fixtures'

/**
 * The behavior tests of Mention Input. Upstream has no mention input, so this file is the spec
 * (decision 66, `docs/design/log/mention-input.md`: the 67 rows, the defaults, the API and the
 * neutral suite plan): it is written once in the neutral form and runs on every adapter that has
 * the port and on the React mirror; an adapter without it skips the file (`ported`).
 *
 * Text reaches the field through `type`, `edit` and `deleteBackward` (see `fixtures.tsx`): the
 * value and caret are written and an `input` event of the `inputType` under test follows, so
 * every engine sees the same events. jsdom has no `execCommand`, so an insertion there takes the
 * `setRangeText` path unless a test stubs it (`stubExecCommand`). The blocks marked Chromium
 * (`skipIf(isJSDOM)`) need layout (the anchor) or the browser's own editing (real keys, undo).
 * The Android composition rule needs a mocked platform module, so it has its own file,
 * `MentionInput.android.test.tsx`.
 */

const NO_PEOPLE_MATCH = '@zz'

const query = (trigger: string, text: string, start: number, end = start + 1 + text.length) => ({
  trigger,
  text,
  start,
  end,
})

const useStatusTimers = () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  })
  afterEach(() => {
    vi.useRealTimers()
  })
}

const preventDefault = (event: Event) => event.preventDefault()

function Replaced(props: { field: string }) {
  return (
    <MentionInput.Root items={PEOPLE}>
      <MentionInput.Input key={props.field} data-testid="input" aria-label="Comment" />
      <MentionInput.Portal>
        <MentionInput.Positioner>
          <MentionInput.Popup>
            <MentionInput.List data-testid="list" aria-label="People">
              {(item: any) => (
                <MentionInput.Item key={item.id} value={item} data-testid={`item-${item.id}`}>
                  {item.label}
                </MentionInput.Item>
              )}
            </MentionInput.List>
          </MentionInput.Popup>
        </MentionInput.Positioner>
      </MentionInput.Portal>
    </MentionInput.Root>
  )
}

/** Cancels every insertion and writes `Hi [<id>] ` itself. */
function CancelsAndRewrites() {
  const [value, setValue] = React.useState('')
  return (
    <Basic
      rootProps={{
        value,
        onValueChange: (next: string) => setValue(next),
        onItemInsert: (person: any, eventDetails: any) => {
          eventDetails.cancel()
          setValue(`Hi [${person.id}] `)
        },
      }}
    />
  )
}

/** The platform's undo modifier: Meta+Z on macOS, Control+Z elsewhere. */
const undoModifier = () => (/Mac/i.test(navigator.platform) ? 'Meta' : 'Control')

/** Types with the browser's own keyboard (Chromium only). */
async function keyboard(text: string) {
  const { userEvent: browserUser } = await import('vitest/browser')
  await act(async () => {
    await browserUser.keyboard(text)
  })
  await settle()
}

const FIELD_STYLE = {
  font: '16px/20px monospace',
  width: '160px',
  height: '60px',
  padding: '0',
  border: '0',
  margin: '24px 40px',
  overflow: 'hidden',
  resize: 'none',
  boxSizing: 'border-box',
  display: 'block',
  whiteSpace: 'pre-wrap',
}
const POPUP_STYLE = { width: '100px', margin: '0', padding: '0' }

/** The trigger character's rectangle, from a Range over the same text in a styled div. */
function triggerRect(index: number) {
  const field = input()
  const style = getComputedStyle(field)
  const rect = field.getBoundingClientRect()
  const mirror = document.createElement('div')
  for (const property of [
    'direction',
    'boxSizing',
    'width',
    'fontFamily',
    'fontSize',
    'fontWeight',
    'fontStyle',
    'lineHeight',
    'letterSpacing',
    'wordSpacing',
    'textTransform',
    'textIndent',
    'tabSize',
    'paddingTop',
    'paddingRight',
    'paddingBottom',
    'paddingLeft',
  ] as const) {
    ;(mirror.style as any)[property] = (style as any)[property]
  }
  Object.assign(mirror.style, {
    position: 'fixed',
    top: `${rect.top}px`,
    left: `${rect.left}px`,
    whiteSpace: 'pre-wrap',
    overflowWrap: 'break-word',
    visibility: 'hidden',
    margin: '0',
    border: '0',
  })
  mirror.textContent = field.value
  document.body.append(mirror)
  const range = document.createRange()
  range.setStart(mirror.firstChild!, index)
  range.setEnd(mirror.firstChild!, index + 1)
  const measured = range.getBoundingClientRect()
  mirror.remove()
  return new DOMRect(
    measured.left - field.scrollLeft,
    measured.top - field.scrollTop,
    measured.width,
    measured.height,
  )
}

async function scrollField(top: number) {
  await act(async () => {
    input().scrollTop = top
    input().dispatchEvent(new Event('scroll'))
  })
  await settle()
  await frames()
}

const near = (actual: number, expected: number) =>
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(1)

describe.skipIf(!ported)('<MentionInput />', () => {
  const { render, renderToString } = createRenderer()

  /** Renders `element`, focuses the field and types `text` into it. */
  async function renderTyped(element: any, text = 'Hi @al') {
    const result = await render(element)
    await focus()
    await caretAtEnd()
    await type(text)
    return result
  }

  describe('semantics', () => {
    it('keeps the textarea a textbox: no role attribute, no aria-expanded', async () => {
      await renderTyped(<Basic />)

      expect(input().tagName).toBe('TEXTAREA')
      expect(isOpen()).toBe(true)
      expect(input()).not.toHaveAttribute('role')
      expect(input()).not.toHaveAttribute('aria-expanded')
      expect(screen.getByRole('textbox', { name: 'Comment' })).toBe(input())
    })

    it('sets aria-autocomplete="list" and aria-haspopup="listbox" on the textarea, open or not', async () => {
      await render(<Basic />)

      expect(input()).toHaveAttribute('aria-autocomplete', 'list')
      expect(input()).toHaveAttribute('aria-haspopup', 'listbox')

      await focus()
      await type('@')
      expect(isOpen()).toBe(true)
      expect(input()).toHaveAttribute('aria-autocomplete', 'list')
      expect(input()).toHaveAttribute('aria-haspopup', 'listbox')
    })

    it('points aria-controls at the List only while the popup is open', async () => {
      await render(<Basic />)
      expect(input()).not.toHaveAttribute('aria-controls')

      await focus()
      await type('@')
      expect(input()).toHaveAttribute('aria-controls', listbox().id)
      expect(listbox().id).not.toBe('')

      await pressKey('Escape')
      await frames()
      expect(isOpen()).toBe(false)
      expect(input()).not.toHaveAttribute('aria-controls')
    })

    it('points aria-activedescendant at the highlighted option and removes it when closed', async () => {
      await renderTyped(<Basic />, '@')
      expect(highlighted()).toEqual(['Alice'])
      expect(input()).toHaveAttribute('aria-activedescendant', item('alice').id)

      await pressKey('ArrowDown')
      expect(input()).toHaveAttribute('aria-activedescendant', item('alan').id)

      await pressKey('Escape')
      await frames()
      expect(input()).not.toHaveAttribute('aria-activedescendant')
    })

    it('has no aria-activedescendant while nothing is highlighted', async () => {
      await renderTyped(<Basic rootProps={{ autoHighlight: false }} />, '@')

      expect(isOpen()).toBe(true)
      expect(highlighted()).toEqual([])
      expect(input()).not.toHaveAttribute('aria-activedescendant')
    })

    it('makes a single-line input a combobox with aria-expanded false, then true', async () => {
      await render(<SingleLine />)

      expect(input().tagName).toBe('INPUT')
      expect(input()).toHaveAttribute('role', 'combobox')
      expect(input()).toHaveAttribute('aria-expanded', 'false')
      expect(input()).toHaveAttribute('aria-autocomplete', 'list')
      expect(input()).not.toHaveAttribute('aria-haspopup')

      await focus()
      await type('@')
      expect(input()).toHaveAttribute('aria-expanded', 'true')
      expect(input()).toHaveAttribute('aria-controls', listbox().id)
      expect(input()).toHaveAttribute('aria-activedescendant', item('alice').id)
      expect(screen.getByRole('combobox', { name: 'Comment' })).toBe(input())
    })

    it('renders the List as a named listbox of options without aria-selected', async () => {
      await renderTyped(<Basic />, '@')

      expect(screen.getByRole('listbox', { name: 'People' })).toBe(listbox())
      expect(options()).toEqual(['Alice', 'Alan', 'Bob', 'Carol', 'Dave'])
      for (const element of screen.getAllByRole('option')) {
        expect(element).not.toHaveAttribute('aria-selected')
        expect(element.id).not.toBe('')
      }
    })

    it('marks the highlighted option with data-highlighted and the disabled one aria-disabled', async () => {
      await renderTyped(<Basic />, '@')

      expect(item('alice')).toHaveAttribute('data-highlighted')
      expect(item('alan')).not.toHaveAttribute('data-highlighted')
      expect(item('carol')).toHaveAttribute('aria-disabled', 'true')
    })

    it('sets autocomplete="off" unless the app sets it', async () => {
      await render(<Basic />)
      expect(input()).toHaveAttribute('autocomplete', 'off')
    })

    it('keeps the autocomplete the app sets', async () => {
      await render(<Basic inputProps={{ autoComplete: 'on' }} />)
      expect(input()).toHaveAttribute('autocomplete', 'on')
    })

    it('passes the textarea attributes through', async () => {
      await render(
        <Basic
          inputProps={{ rows: 4, placeholder: 'Write a comment', spellCheck: false, dir: 'auto' }}
        />,
      )

      expect(input()).toHaveAttribute('rows', '4')
      expect(input()).toHaveAttribute('placeholder', 'Write a comment')
      expect(input()).toHaveAttribute('spellcheck', 'false')
      expect(input()).toHaveAttribute('dir', 'auto')
    })

    it('sets no enterkeyhint, autocorrect or autocapitalize of its own', async () => {
      await render(<Basic />)

      expect(input()).not.toHaveAttribute('enterkeyhint')
      expect(input()).not.toHaveAttribute('autocorrect')
      expect(input()).not.toHaveAttribute('autocapitalize')
      expect(input()).not.toHaveAttribute('spellcheck')
    })

    it('keeps DOM focus on the field while the popup is open; nothing in it is a Tab stop', async () => {
      await renderTyped(<Basic />, '@')
      await pressKey('ArrowDown')

      expect(input()).toHaveFocus()
      for (const element of screen.getAllByRole('option')) {
        expect(element.tabIndex).toBe(-1)
      }
    })
  })

  describe('triggers', () => {
    it.each([
      { name: 'at the start', before: '' },
      { name: 'after a space', before: 'Hi ' },
      { name: 'after a line break', before: 'Hi\n' },
      { name: 'after an opening parenthesis', before: 'Hi (' },
      { name: 'after an opening bracket', before: 'Hi 「' },
      { name: 'after an initial quote', before: 'Hi “' },
      { name: 'after a straight quote', before: 'Hi "' },
      { name: 'after a Han character', before: '田' },
      { name: 'after a Hiragana character', before: 'これ' },
      { name: 'after a Thai character', before: 'สวัสดี' },
    ])('opens on @ $name', async ({ before }) => {
      await render(<Basic rootProps={{ defaultValue: before }} />)
      await focus()
      await caretAtEnd()
      expect(isOpen()).toBe(false)

      await type('@')

      expect(isOpen()).toBe(true)
      expect(options()).toHaveLength(5)
    })

    it.each([
      { name: 'a letter', before: 'a' },
      { name: 'a digit', before: '1' },
      { name: 'a combining mark', before: 'é' },
      { name: 'a closing parenthesis', before: '(x)' },
    ])('does not open on @ after $name', async ({ before }) => {
      const onOpenChange = vi.fn()
      await render(<Basic rootProps={{ defaultValue: before, onOpenChange }} />)
      await focus()
      await caretAtEnd()

      await type('@')

      expect(isOpen()).toBe(false)
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('never opens while an email address is typed', async () => {
      const onOpenChange = vi.fn()
      const onQueryChange = vi.fn()
      await renderTyped(<Basic rootProps={{ onOpenChange, onQueryChange }} />, 'a@b.com')

      expect(input().value).toBe('a@b.com')
      expect(isOpen()).toBe(false)
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(onQueryChange).not.toHaveBeenCalled()
    })

    it('starts a new query on the second of two @', async () => {
      const onQueryChange = vi.fn()
      await renderTyped(<Basic rootProps={{ onQueryChange }} />, '@')
      expect(lastCall(onQueryChange)[0]).toEqual(query('@', '', 0))

      await type('@')

      expect(isOpen()).toBe(true)
      expect(lastCall(onQueryChange)[0]).toEqual(query('@', '', 1))
    })

    it.each([
      { name: 'at the start of the field', before: '', opens: true },
      { name: 'at the start of a later line', before: 'Hi\n', opens: true },
      { name: 'after a space on a line', before: 'Hi ', opens: false },
    ])('opens a startOfLine trigger only at a line start: $name', async ({ before, opens }) => {
      await render(<Triggers rootProps={{ defaultValue: before }} />)
      await focus()
      await caretAtEnd()

      await type('/')

      expect(isOpen()).toBe(opens)
    })

    it('opens each listed trigger with its own items and reports which one is active', async () => {
      const onQueryChange = vi.fn()
      await renderTyped(<Triggers rootProps={{ onQueryChange }} />, '#')

      expect(lastCall(onQueryChange)[0]).toEqual(query('#', '', 0))
      expect(options()).toEqual(['good first issue', 'good second', 'bug'])
      expect(input()).toHaveAttribute('data-trigger', '#')

      await type(' :')
      expect(lastCall(onQueryChange)[0]).toEqual(query(':', '', 2))
      expect(options()).toEqual(['smile', 'smirk'])
      expect(input()).toHaveAttribute('data-trigger', ':')
    })

    it('logs a dev error for a trigger longer than one code point and ignores it', async () => {
      await expect(async () => {
        await render(<Basic rootProps={{ trigger: ['@', '::'] }} />)
      }).toErrorDev(/^Base UI: /)

      await focus()
      await type('::')
      expect(isOpen()).toBe(false)

      await type(' @')
      expect(isOpen()).toBe(true)
    })

    it('takes a trigger outside the Basic Multilingual Plane as one character', async () => {
      await expect(async () => {
        await render(<Basic rootProps={{ trigger: '🙂' }} />)
      }).not.toErrorDev()

      await focus()
      await type('🙂')
      expect(isOpen()).toBe(true)
    })

    it.each([
      { name: 'not listed', trigger: '@', opens: false },
      { name: 'listed', trigger: ['@', '＠'], opens: true },
    ])('opens on the full-width ＠ only when it is listed: $name', async ({ trigger, opens }) => {
      await render(<Basic rootProps={{ trigger }} />)
      await focus()

      await type('＠')

      expect(isOpen()).toBe(opens)
    })
  })

  describe('query', () => {
    it('is the text from after the trigger to the caret', async () => {
      const onQueryChange = vi.fn()
      await renderTyped(<Basic rootProps={{ onQueryChange }} />)

      expect(lastCall(onQueryChange)[0]).toEqual(query('@', 'al', 3))
      expect(reasons(onQueryChange)).toEqual(['input-change', 'input-change', 'input-change'])
      expect(values(onQueryChange)).toEqual([
        query('@', '', 3),
        query('@', 'a', 3),
        query('@', 'al', 3),
      ])
    })

    it('counts start and end in UTF-16 code units after a character outside the BMP', async () => {
      const onQueryChange = vi.fn()
      await renderTyped(<Basic rootProps={{ onQueryChange }} />, '😄 @al')

      expect(lastCall(onQueryChange)[0]).toEqual(query('@', 'al', 3))
      expect(input().value.slice(3, 4)).toBe('@')
    })

    it('stops at the caret when text follows it', async () => {
      const onQueryChange = vi.fn()
      await renderTyped(<Basic rootProps={{ onQueryChange }} />, 'Hi @alice')

      await moveCaret(6)

      expect(lastCall(onQueryChange)).toEqual([query('@', 'al', 3), expect.anything()])
      expect(lastCall(onQueryChange)[1].reason).toBe('none')
      expect(options()).toEqual(['Alice', 'Alan'])
    })

    it('filters the list by the query text', async () => {
      await renderTyped(<Basic />, 'Hi @')
      expect(options()).toEqual(['Alice', 'Alan', 'Bob', 'Carol', 'Dave'])

      await type('al')

      expect(options()).toEqual(['Alice', 'Alan'])
    })

    it('shows the first `limit` items for an empty query', async () => {
      await renderTyped(<Basic rootProps={{ limit: 2 }} />, '@')

      expect(options()).toEqual(['Alice', 'Alan'])
    })

    it('shows the items as given with filter={null}', async () => {
      await renderTyped(<Basic rootProps={{ filter: null }} />, NO_PEOPLE_MATCH)

      expect(options()).toEqual(['Alice', 'Alan', 'Bob', 'Carol', 'Dave'])
    })

    it('ends at a space: null with input-change, and the popup closes', async () => {
      const onQueryChange = vi.fn()
      await renderTyped(<Basic rootProps={{ onQueryChange }} />)
      expect(isOpen()).toBe(true)

      await type(' ')

      expect(lastCall(onQueryChange)[0]).toBe(null)
      expect(lastCall(onQueryChange)[1].reason).toBe('input-change')
      expect(isOpen()).toBe(false)
    })

    it('keeps a spaced query open while an item matches (allowSpaces)', async () => {
      const onQueryChange = vi.fn()
      await renderTyped(<Triggers rootProps={{ onQueryChange }} />, '#good f')

      expect(isOpen()).toBe(true)
      expect(lastCall(onQueryChange)[0]).toEqual(query('#', 'good f', 0))
      expect(options()).toEqual(['good first issue'])
    })

    it('ends a spaced query once it holds a space and nothing matches (allowSpaces)', async () => {
      const onQueryChange = vi.fn()
      await renderTyped(<Triggers rootProps={{ onQueryChange }} />, '#good ')
      expect(isOpen()).toBe(true)

      await type('x')

      expect(isOpen()).toBe(false)
      expect(lastCall(onQueryChange)[0]).toBe(null)
    })

    it('keeps an unspaced query that matches nothing open (allowSpaces)', async () => {
      await renderTyped(<Triggers />, '#zz')

      expect(isOpen()).toBe(true)
      expect(options()).toEqual([])
    })

    it('ends a spaced query at a second space in a row (allowSpaces)', async () => {
      await renderTyped(<Triggers rootProps={{ filter: null }} />, '#good ')
      expect(isOpen()).toBe(true)

      await type(' ')

      expect(isOpen()).toBe(false)
    })

    it.each([
      { name: 'a trigger without allowSpaces', element: <Basic />, text: '@al' },
      { name: 'a trigger with allowSpaces', element: <Triggers />, text: '#good' },
    ])('ends at a line break for $name', async ({ element, text }) => {
      await render(element)
      await focus()
      await type(text)
      expect(isOpen()).toBe(true)

      await edit(`${text}\n`, { inputType: 'insertLineBreak' })

      expect(isOpen()).toBe(false)
    })

    it('has no query while text is selected', async () => {
      const onQueryChange = vi.fn()
      await renderTyped(<Basic rootProps={{ onQueryChange }} />)
      expect(isOpen()).toBe(true)

      await moveCaret(4, 6)

      expect(lastCall(onQueryChange)).toEqual([null, expect.anything()])
      expect(lastCall(onQueryChange)[1].reason).toBe('none')
      expect(isOpen()).toBe(false)
    })

    it('reports null with reason none when the caret leaves the query', async () => {
      const onQueryChange = vi.fn()
      await renderTyped(<Basic rootProps={{ onQueryChange }} />)

      await moveCaret(1)

      expect(lastCall(onQueryChange)[0]).toBe(null)
      expect(lastCall(onQueryChange)[1].reason).toBe('none')
    })

    it('reports a query reached by a caret move without opening the popup', async () => {
      const onQueryChange = vi.fn()
      await render(<Basic rootProps={{ defaultValue: 'Hi @al', onQueryChange }} />)
      await focus()
      await moveCaret(0)
      expect(isOpen()).toBe(false)

      await moveCaret(6)

      expect(lastCall(onQueryChange)).toEqual([query('@', 'al', 3), expect.anything()])
      expect(lastCall(onQueryChange)[1].reason).toBe('none')
      expect(isOpen()).toBe(false)
    })

    it('reports null with reason none on blur', async () => {
      const onQueryChange = vi.fn()
      await renderTyped(<Basic rootProps={{ onQueryChange }} />)

      await focus(button('After'))

      expect(lastCall(onQueryChange)[0]).toBe(null)
      expect(lastCall(onQueryChange)[1].reason).toBe('none')
    })

    it('reports null with reason item-press after an insertion', async () => {
      const onQueryChange = vi.fn()
      await renderTyped(<Basic rootProps={{ onQueryChange }} />)

      await pressKey('Enter')

      expect(lastCall(onQueryChange)[0]).toBe(null)
      expect(lastCall(onQueryChange)[1].reason).toBe('item-press')
    })

    it('sets data-trigger on the Input while a query is active, dismissed or not', async () => {
      await render(<Basic />)
      await focus()
      expect(input()).not.toHaveAttribute('data-trigger')

      await type('Hi @al')
      expect(input()).toHaveAttribute('data-trigger', '@')

      await pressKey('Escape')
      expect(isOpen()).toBe(false)
      expect(input()).toHaveAttribute('data-trigger', '@')

      await moveCaret(1)
      expect(input()).not.toHaveAttribute('data-trigger')
    })
  })

  describe('opening and closing', () => {
    it.each([
      { name: 'insertText', inputType: 'insertText' },
      { name: 'insertCompositionText', inputType: 'insertCompositionText' },
      { name: 'an input event without inputType', inputType: null },
    ])('opens on $name that leaves the caret in a query', async ({ inputType }) => {
      const onOpenChange = vi.fn()
      await render(<Basic rootProps={{ onOpenChange }} />)
      await focus()

      await edit('Hi @', { inputType, data: '@' })

      expect(isOpen()).toBe(true)
      expect(values(onOpenChange)).toEqual([true])
      expect(reasons(onOpenChange)).toEqual(['input-change'])
    })

    it.each([
      { name: 'insertFromPaste', inputType: 'insertFromPaste' },
      { name: 'insertFromDrop', inputType: 'insertFromDrop' },
      { name: 'insertReplacementText', inputType: 'insertReplacementText' },
      { name: 'historyUndo', inputType: 'historyUndo' },
      { name: 'historyRedo', inputType: 'historyRedo' },
      { name: 'deleteContentBackward', inputType: 'deleteContentBackward' },
      { name: 'deleteContentForward', inputType: 'deleteContentForward' },
      { name: 'deleteWordBackward', inputType: 'deleteWordBackward' },
    ])('does not open on $name', async ({ inputType }) => {
      const onOpenChange = vi.fn()
      const onQueryChange = vi.fn()
      await render(<Basic rootProps={{ onOpenChange, onQueryChange }} />)
      await focus()

      await edit('Hi @al', { inputType })

      expect(lastCall(onQueryChange)[0]).toEqual(query('@', 'al', 3))
      expect(isOpen()).toBe(false)
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('does not open when Backspace deletes into a query', async () => {
      const onOpenChange = vi.fn()
      await render(<Basic rootProps={{ defaultValue: 'Hi @al ', onOpenChange }} />)
      await focus()
      await caretAtEnd()

      await deleteBackward()

      expect(input().value).toBe('Hi @al')
      expect(isOpen()).toBe(false)
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('updates an open popup on a deletion', async () => {
      await renderTyped(<Basic />, 'Hi @alb')
      expect(options()).toEqual([])

      await deleteBackward()

      expect(isOpen()).toBe(true)
      expect(options()).toEqual(['Alice', 'Alan'])
    })

    it('updates an open popup on a paste', async () => {
      await renderTyped(<Basic />, 'Hi @')
      expect(options()).toHaveLength(5)

      await edit('Hi @bo', { inputType: 'insertFromPaste', data: 'bo' })

      expect(isOpen()).toBe(true)
      expect(options()).toEqual(['Bob'])
    })

    it('closes when Backspace deletes the trigger', async () => {
      await renderTyped(<Basic />, 'Hi @')
      expect(isOpen()).toBe(true)

      await deleteBackward()

      expect(isOpen()).toBe(false)
    })

    it('closes on Escape and keeps the query closed while typing in it', async () => {
      const onOpenChange = vi.fn()
      await renderTyped(<Basic rootProps={{ onOpenChange }} />, 'Hi @a')

      await pressKey('Escape')
      expect(isOpen()).toBe(false)
      expect(lastCall(onOpenChange)).toEqual([false, expect.anything()])
      expect(lastCall(onOpenChange)[1].reason).toBe('escape-key')

      await type('l')

      expect(input().value).toBe('Hi @al')
      expect(isOpen()).toBe(false)
    })

    it('opens again on a new trigger after an Escape', async () => {
      await renderTyped(<Basic />, 'Hi @a')
      await pressKey('Escape')
      expect(isOpen()).toBe(false)

      await type(' @')

      expect(isOpen()).toBe(true)
    })

    it('opens again when typing in a dismissed query after the caret left it', async () => {
      await renderTyped(<Basic />, 'Hi @a')
      await pressKey('Escape')
      await moveCaret(1)
      await moveCaret(5)
      expect(isOpen()).toBe(false)

      await type('l')

      expect(isOpen()).toBe(true)
      expect(options()).toEqual(['Alice', 'Alan'])
    })

    it.each([
      { name: 'before the trigger', caret: 2 },
      { name: 'to the start of the field', caret: 0 },
    ])('closes with reason none when the caret moves $name', async ({ caret }) => {
      const onOpenChange = vi.fn()
      await renderTyped(<Basic rootProps={{ onOpenChange }} />)
      expect(isOpen()).toBe(true)

      await moveCaret(caret)

      expect(isOpen()).toBe(false)
      expect(lastCall(onOpenChange)).toEqual([false, expect.anything()])
      expect(lastCall(onOpenChange)[1].reason).toBe('none')
    })

    it('stays open when the caret moves within the query', async () => {
      const onQueryChange = vi.fn()
      await renderTyped(<Basic rootProps={{ onQueryChange }} />)

      await moveCaret(5)

      expect(isOpen()).toBe(true)
      expect(lastCall(onQueryChange)[0]).toEqual(query('@', 'a', 3))
    })

    it('closes with focus-out on blur', async () => {
      const onOpenChange = vi.fn()
      await renderTyped(<Basic rootProps={{ onOpenChange }} />)
      expect(isOpen()).toBe(true)

      await focus(button('After'))

      expect(isOpen()).toBe(false)
      expect(lastCall(onOpenChange)[1].reason).toBe('focus-out')
    })

    it('closes with outside-press on a press outside', async () => {
      const onOpenChange = vi.fn()
      const { user } = await renderTyped(<Basic rootProps={{ onOpenChange }} />)
      expect(isOpen()).toBe(true)

      await user.click(screen.getByTestId('outside'))

      expect(isOpen()).toBe(false)
      expect(values(onOpenChange)).toEqual([true, false])
      expect(reasons(onOpenChange)).toEqual(['input-change', 'outside-press'])
    })

    it('stays closed when onOpenChange cancels the opening', async () => {
      const onOpenChange = vi.fn((open: boolean, eventDetails: any) => {
        if (open) {
          eventDetails.cancel()
        }
      })
      await renderTyped(<Basic rootProps={{ onOpenChange }} />)

      expect(onOpenChange).toHaveBeenCalled()
      expect(isOpen()).toBe(false)
      expect(queryListbox()).toBe(null)
    })

    it('stays open when onOpenChange cancels the closing', async () => {
      const onOpenChange = vi.fn((open: boolean, eventDetails: any) => {
        if (!open) {
          eventDetails.cancel()
        }
      })
      await renderTyped(<Basic rootProps={{ onOpenChange }} />)

      await pressKey('Escape')

      expect(lastCall(onOpenChange)[0]).toBe(false)
      expect(isOpen()).toBe(true)
    })

    it.each([
      { name: 'disabled', prop: 'disabled' },
      { name: 'readOnly', prop: 'readOnly' },
    ])('closes when $name turns on', async ({ prop }) => {
      const { setProps } = await renderTyped(<Basic />)
      expect(isOpen()).toBe(true)

      await setProps({ rootProps: { [prop]: true } })
      await settle()

      expect(isOpen()).toBe(false)
    })

    it('calls onOpenChangeComplete with false after closing', async () => {
      const onOpenChangeComplete = vi.fn()
      await renderTyped(<Basic rootProps={{ onOpenChangeComplete }} />)

      await pressKey('Escape')

      await waitFor(() => {
        expect(onOpenChangeComplete).toHaveBeenLastCalledWith(false)
      })
    })

    it('keeps the popup open with Empty and data-empty while nothing matches', async () => {
      await renderTyped(<Basic empty />, 'Hi @al')
      expect(screen.getByTestId('empty').textContent).toBe('')
      expect(popup()).not.toHaveAttribute('data-empty')
      expect(input()).not.toHaveAttribute('data-list-empty')

      await type('zz')

      expect(isOpen()).toBe(true)
      expect(options()).toEqual([])
      expect(screen.getByTestId('empty').textContent).toBe('No people found')
      expect(popup()).toHaveAttribute('data-empty')
      expect(input()).toHaveAttribute('data-list-empty')
    })

    it('places the Positioner at the bottom, aligned to the start', async () => {
      await renderTyped(<Basic />, '@')

      expect(positioner()).toHaveAttribute('data-side', 'bottom')
      expect(positioner()).toHaveAttribute('data-align', 'start')
      expect(input()).toHaveAttribute('data-popup-side', 'bottom')
    })
  })

  describe('keyboard', () => {
    it('moves the highlight with ArrowDown and ArrowUp, prevented, skipping the disabled item and looping', async () => {
      await renderTyped(<Basic />, '@')
      expect(highlighted()).toEqual(['Alice'])

      expect(await pressKey('ArrowDown')).toBe(false)
      expect(highlighted()).toEqual(['Alan'])
      await pressKey('ArrowDown')
      expect(highlighted()).toEqual(['Bob'])
      await pressKey('ArrowDown')
      expect(highlighted()).toEqual(['Dave'])
      await pressKey('ArrowDown')
      expect(highlighted()).toEqual(['Alice'])

      expect(await pressKey('ArrowUp')).toBe(false)
      expect(highlighted()).toEqual(['Dave'])
    })

    it('stops at the ends with loopFocus={false}', async () => {
      await renderTyped(<Basic rootProps={{ loopFocus: false }} />, '@')

      await pressKey('ArrowUp')

      expect(highlighted()).toEqual(['Alice'])
    })

    it.each([
      { name: 'ArrowDown', key: 'ArrowDown' },
      { name: 'ArrowUp', key: 'ArrowUp' },
      { name: 'Enter', key: 'Enter' },
      { name: 'Escape', key: 'Escape' },
    ])('does not prevent $name while the popup is closed', async ({ key }) => {
      await render(<Basic rootProps={{ defaultValue: 'Hi' }} />)
      await focus()
      expect(isOpen()).toBe(false)

      expect(await pressKey(key)).toBe(true)
    })

    it('inserts the highlighted item on Enter and prevents it', async () => {
      await renderTyped(<Basic />)

      expect(await pressKey('Enter')).toBe(false)

      expect(input().value).toBe('Hi @Alice ')
      expect(isOpen()).toBe(false)
    })

    it('inserts the item ArrowDown highlighted', async () => {
      await renderTyped(<Basic />)
      await pressKey('ArrowDown')

      await pressKey('Enter')

      expect(input().value).toBe('Hi @Alan ')
    })

    it('leaves Enter to the field when nothing is highlighted and closes with the query', async () => {
      await renderTyped(<Basic rootProps={{ autoHighlight: false }} />)
      expect(isOpen()).toBe(true)

      expect(await pressKey('Enter')).toBe(true)
      await type('\n')

      expect(input().value).toBe('Hi @al\n')
      expect(isOpen()).toBe(false)
    })

    it('never inserts on Tab and does not prevent it', async () => {
      const onValueChange = vi.fn()
      const { user } = await renderTyped(<Basic rootProps={{ onValueChange }} />)
      onValueChange.mockClear()

      expect(await pressKey('Tab')).toBe(true)
      expect(input().value).toBe('Hi @al')

      await user.tab()

      expect(button('After')).toHaveFocus()
      expect(input().value).toBe('Hi @al')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(isOpen()).toBe(false)
    })

    it.each([
      { name: 'Shift+Enter', key: 'Enter', init: { shiftKey: true } },
      { name: 'Ctrl+Enter', key: 'Enter', init: { ctrlKey: true } },
      { name: 'Meta+Enter', key: 'Enter', init: { metaKey: true } },
      { name: 'Alt+Enter', key: 'Enter', init: { altKey: true } },
      { name: 'Ctrl+ArrowDown', key: 'ArrowDown', init: { ctrlKey: true } },
      { name: 'Shift+ArrowDown', key: 'ArrowDown', init: { shiftKey: true } },
      { name: 'Alt+ArrowDown', key: 'ArrowDown', init: { altKey: true } },
      { name: 'Meta+ArrowUp', key: 'ArrowUp', init: { metaKey: true } },
    ])('does not handle $name', async ({ key, init }) => {
      await renderTyped(<Basic />)
      expect(highlighted()).toEqual(['Alice'])

      expect(await pressKey(key, init)).toBe(true)

      expect(highlighted()).toEqual(['Alice'])
      expect(input().value).toBe('Hi @al')
    })

    it.each([
      { name: 'Home', key: 'Home' },
      { name: 'End', key: 'End' },
      { name: 'ArrowLeft', key: 'ArrowLeft' },
      { name: 'ArrowRight', key: 'ArrowRight' },
      { name: 'PageUp', key: 'PageUp' },
      { name: 'PageDown', key: 'PageDown' },
      { name: 'Space', key: ' ' },
      { name: 'Backspace', key: 'Backspace' },
      { name: 'Delete', key: 'Delete' },
    ])('leaves $name to the field while open', async ({ key }) => {
      await renderTyped(<Basic />)
      await pressKey('ArrowDown')
      expect(highlighted()).toEqual(['Alan'])

      expect(await pressKey(key)).toBe(true)

      expect(highlighted()).toEqual(['Alan'])
    })

    it.each([
      { name: 'Enter with isComposing', key: 'Enter', init: { isComposing: true } },
      { name: 'Enter with key code 229', key: 'Enter', init: { keyCode: 229, which: 229 } },
      { name: 'ArrowDown with isComposing', key: 'ArrowDown', init: { isComposing: true } },
      { name: 'Escape with key code 229', key: 'Escape', init: { keyCode: 229, which: 229 } },
    ])('does not handle $name', async ({ key, init }) => {
      await renderTyped(<Basic />)

      expect(await pressKey(key, init)).toBe(true)

      expect(input().value).toBe('Hi @al')
      expect(highlighted()).toEqual(['Alice'])
      expect(isOpen()).toBe(true)
    })

    it('does not handle a key already prevented', async () => {
      await renderTyped(<Basic />)
      document.addEventListener('keydown', preventDefault, true)
      onTestFinished(() => document.removeEventListener('keydown', preventDefault, true))

      await pressKey('ArrowDown')
      await pressKey('Enter')

      expect(highlighted()).toEqual(['Alice'])
      expect(input().value).toBe('Hi @al')
    })

    it('stops Escape on an open popup and lets it through on a closed one', async () => {
      const onDocumentKeyDown = vi.fn()
      document.addEventListener('keydown', onDocumentKeyDown)
      onTestFinished(() => document.removeEventListener('keydown', onDocumentKeyDown))
      await renderTyped(<Basic />)
      onDocumentKeyDown.mockClear()
      expect(isOpen()).toBe(true)

      await pressKey('Escape')
      expect(isOpen()).toBe(false)
      expect(onDocumentKeyDown).not.toHaveBeenCalled()

      await pressKey('Escape')
      expect(onDocumentKeyDown).toHaveBeenCalledTimes(1)
    })

    it('handles no key with the popup closed: ArrowDown keeps the value and opens nothing', async () => {
      const onOpenChange = vi.fn()
      await render(<Basic rootProps={{ defaultValue: 'Hi @al', onOpenChange }} />)
      await focus()
      await caretAtEnd()

      await pressKey('ArrowDown')

      expect(isOpen()).toBe(false)
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('highlights the first enabled item again when the list changes', async () => {
      await renderTyped(<Basic />, '@')
      await pressKey('ArrowDown')
      expect(highlighted()).toEqual(['Alan'])

      await type('b')

      expect(highlighted()).toEqual(['Bob'])
    })

    it('highlights nothing and inserts nothing when only a disabled item matches', async () => {
      await renderTyped(<Basic />, 'Hi @car')
      expect(options()).toEqual(['Carol'])
      expect(highlighted()).toEqual([])

      expect(await pressKey('Enter')).toBe(true)

      expect(input().value).toBe('Hi @car')
    })

    it('reports a highlight with onItemHighlighted', async () => {
      const onItemHighlighted = vi.fn()
      await renderTyped(<Basic rootProps={{ onItemHighlighted }} />, '@')

      await pressKey('ArrowDown')

      expect(lastCall(onItemHighlighted)[0]).toEqual(PEOPLE[1])
    })
  })

  describe('pointer', () => {
    it('inserts a pressed item and keeps focus in the field', async () => {
      const onValueChange = vi.fn()
      const { user } = await renderTyped(<Basic rootProps={{ onValueChange }} />)

      await user.click(item('alan'))

      expect(input().value).toBe('Hi @Alan ')
      expect(input()).toHaveFocus()
      expect(lastCall(onValueChange)[1].reason).toBe('item-press')
      expect(isOpen()).toBe(false)
    })

    it('does not insert a pressed disabled item', async () => {
      const { user } = await renderTyped(<Basic />, 'Hi @')

      await user.click(item('carol'))

      expect(input().value).toBe('Hi @')
      expect(input()).toHaveFocus()
    })

    it('highlights an item under the pointer', async () => {
      const { user } = await renderTyped(<Basic />, '@')

      await user.hover(item('bob'))

      expect(highlighted()).toEqual(['Bob'])
    })

    it('does not highlight on hover with highlightItemOnHover={false}', async () => {
      const { user } = await renderTyped(<Basic rootProps={{ highlightItemOnHover: false }} />, '@')

      await user.hover(item('bob'))

      expect(highlighted()).toEqual(['Alice'])
    })
  })

  describe('insertion', () => {
    it('replaces the trigger and query with the trigger, the label and a space; the caret after it', async () => {
      await renderTyped(<Basic />)

      await pressKey('Enter')

      expect(input().value).toBe('Hi @Alice ')
      expect(input().selectionStart).toBe(10)
      expect(input().selectionEnd).toBe(10)
    })

    it('keeps the text after the caret', async () => {
      await render(<Basic rootProps={{ defaultValue: 'Hi , bye' }} />)
      await focus()
      await moveCaret(3)
      await type('@al')
      expect(input().value).toBe('Hi @al, bye')

      await pressKey('Enter')

      expect(input().value).toBe('Hi @Alice , bye')
      expect(input().selectionStart).toBe(10)
    })

    it('leaves the suffix out when whitespace already follows the caret', async () => {
      await render(<Basic rootProps={{ defaultValue: 'Hi  bye' }} />)
      await focus()
      await moveCaret(3)
      await type('@al')

      await pressKey('Enter')

      expect(input().value).toBe('Hi @Alice bye')
      expect(input().selectionStart).toBe(9)
    })

    it('replaces the trigger to the caret and keeps the rest of the word', async () => {
      await renderTyped(<Basic />, 'Hi @alxyz')
      await moveCaret(6)
      expect(options()).toEqual(['Alice', 'Alan'])

      await pressKey('Enter')

      expect(input().value).toBe('Hi @Alice xyz')
    })

    it('inserts what itemToInsertText returns, with the item and the trigger', async () => {
      const itemToInsertText = vi.fn((person: any, trigger: string) => `${trigger}${person.id}`)
      await renderTyped(<Basic rootProps={{ itemToInsertText }} />)

      await pressKey('Enter')

      expect(input().value).toBe('Hi @alice ')
      expect(itemToInsertText).toHaveBeenCalledWith(PEOPLE[0], '@')
    })

    it('uses itemToStringValue for the default insertion text', async () => {
      await renderTyped(
        <Basic rootProps={{ itemToStringValue: (person: any) => person.label.toUpperCase() }} />,
      )

      await pressKey('Enter')

      expect(input().value).toBe('Hi @ALICE ')
    })

    it('inserts insertSuffix after the text', async () => {
      await renderTyped(<Basic rootProps={{ insertSuffix: ', ' }} />)

      await pressKey('Enter')

      expect(input().value).toBe('Hi @Alice, ')
      expect(input().selectionStart).toBe(11)
    })

    it('inserts the emoji itself with an empty suffix', async () => {
      await renderTyped(<Triggers />, 'Hi :sm')
      expect(options()).toEqual(['smile', 'smirk'])

      await pressKey('Enter')

      expect(input().value).toBe('Hi 😄')
      expect(input().selectionStart).toBe(5)
    })

    it('inserts a spaced query’s item over the whole query (allowSpaces)', async () => {
      await renderTyped(<Triggers />, 'Hi #good s')

      await pressKey('Enter')

      expect(input().value).toBe('Hi #good second ')
    })

    it('calls onItemInsert with the item, the trigger, the range and the text before inserting', async () => {
      let valueDuringCall: string | null = null
      const onItemInsert = vi.fn(() => {
        valueDuringCall = input().value
      })
      await renderTyped(<Basic rootProps={{ onItemInsert }} />)

      await pressKey('Enter')

      expect(onItemInsert).toHaveBeenCalledTimes(1)
      const [inserted, eventDetails] = lastCall(onItemInsert)
      expect(inserted).toEqual(PEOPLE[0])
      expect(eventDetails.reason).toBe('item-press')
      expect(eventDetails.trigger).toBe('@')
      expect(eventDetails.start).toBe(3)
      expect(eventDetails.end).toBe(6)
      expect(eventDetails.text).toBe('@Alice ')
      expect(valueDuringCall).toBe('Hi @al')
    })

    it('reports text without the suffix it leaves out to onItemInsert', async () => {
      const onItemInsert = vi.fn()
      await render(<Basic rootProps={{ defaultValue: 'Hi  bye', onItemInsert }} />)
      await focus()
      await moveCaret(3)
      await type('@al')

      await pressKey('Enter')

      expect(lastCall(onItemInsert)[1].text).toBe('@Alice')
    })

    it('inserts nothing and closes when onItemInsert cancels', async () => {
      const onValueChange = vi.fn()
      const onItemInsert = vi.fn((_item: any, eventDetails: any) => eventDetails.cancel())
      await renderTyped(<Basic rootProps={{ onItemInsert, onValueChange }} />)
      onValueChange.mockClear()

      await pressKey('Enter')

      expect(onItemInsert).toHaveBeenCalledTimes(1)
      expect(input().value).toBe('Hi @al')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(isOpen()).toBe(false)
    })

    it('lets the app edit the value itself after a cancel', async () => {
      await render(<CancelsAndRewrites />)
      await focus()
      await type('Hi @al')

      await pressKey('Enter')

      expect(input().value).toBe('Hi [alice] ')
      expect(isOpen()).toBe(false)
    })

    it('reports the new text to onValueChange with item-press', async () => {
      const onValueChange = vi.fn()
      await renderTyped(<Basic rootProps={{ onValueChange }} />)
      expect(reasons(onValueChange).every((reason) => reason === 'input-change')).toBe(true)

      await pressKey('Enter')

      expect(lastCall(onValueChange)[0]).toBe('Hi @Alice ')
      expect(lastCall(onValueChange)[1].reason).toBe('item-press')
      expect(reasons(onValueChange).filter((reason) => reason === 'item-press')).toHaveLength(1)
    })

    it('inserts through execCommand("insertText") with the query selected', async () => {
      const calls = stubExecCommand('insert')
      await renderTyped(<Basic />)

      await pressKey('Enter')

      expect(calls).toHaveLength(1)
      expect(calls[0]).toEqual({
        command: 'insertText',
        showUI: false,
        value: '@Alice ',
        selectionStart: 3,
        selectionEnd: 6,
        activeElement: input(),
      })
      expect(input().value).toBe('Hi @Alice ')
      expect(input().selectionStart).toBe(10)
    })

    it('reports an execCommand insertion as item-press, once', async () => {
      stubExecCommand('insert')
      const onValueChange = vi.fn()
      await renderTyped(<Basic rootProps={{ onValueChange }} />)
      onValueChange.mockClear()

      await pressKey('Enter')

      expect(values(onValueChange)).toEqual(['Hi @Alice '])
      expect(reasons(onValueChange)).toEqual(['item-press'])
    })

    it.each([
      { name: 'execCommand returns false', mode: 'false' as const },
      { name: 'there is no execCommand', mode: 'absent' as const },
    ])(
      'inserts the same text through setRangeText and one input event when $name',
      async ({ mode }) => {
        stubExecCommand(mode)
        const onValueChange = vi.fn()
        await renderTyped(<Basic rootProps={{ onValueChange }} />)
        onValueChange.mockClear()
        const inputTypes = watchInputTypes()

        await pressKey('Enter')

        expect(input().value).toBe('Hi @Alice ')
        expect(input().selectionStart).toBe(10)
        expect(inputTypes()).toEqual(['insertReplacementText'])
        expect(values(onValueChange)).toEqual(['Hi @Alice '])
        expect(reasons(onValueChange)).toEqual(['item-press'])
      },
    )

    it('does not insert past maxLength; the popup closes', async () => {
      const onValueChange = vi.fn()
      await renderTyped(<Basic rootProps={{ onValueChange }} inputProps={{ maxLength: 8 }} />)
      onValueChange.mockClear()

      await pressKey('Enter')

      expect(input().value).toBe('Hi @al')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(isOpen()).toBe(false)
    })

    it('inserts up to maxLength exactly', async () => {
      await renderTyped(<Basic inputProps={{ maxLength: 10 }} />)

      await pressKey('Enter')

      expect(input().value).toBe('Hi @Alice ')
    })

    it('does not reopen after an insertion with an empty suffix', async () => {
      const onOpenChange = vi.fn()
      await renderTyped(<Basic rootProps={{ insertSuffix: '', onOpenChange }} />)

      await pressKey('Enter')

      expect(input().value).toBe('Hi @Alice')
      expect(isOpen()).toBe(false)
      expect(values(onOpenChange)).toEqual([true, false])
    })

    it('does not reopen when the caret moves back into inserted text', async () => {
      await renderTyped(<Basic />)
      await pressKey('Enter')
      expect(isOpen()).toBe(false)

      await moveCaret(7)

      expect(isOpen()).toBe(false)
    })

    it('does not reopen when Backspace deletes into the inserted text', async () => {
      await renderTyped(<Basic />)
      await pressKey('Enter')
      expect(input().value).toBe('Hi @Alice ')

      await deleteBackward()
      await deleteBackward()

      expect(input().value).toBe('Hi @Alic')
      expect(isOpen()).toBe(false)
    })
  })

  describe('actionsRef', () => {
    it('inserts the first trigger at the caret, focuses the field and opens with imperative-action', async () => {
      const actionsRef = { current: null as any }
      const onOpenChange = vi.fn()
      const onQueryChange = vi.fn()
      await render(
        <Basic rootProps={{ defaultValue: 'Hi ', actionsRef, onOpenChange, onQueryChange }} />,
      )
      await focus()
      await caretAtEnd()
      await focus(button('Before'))
      expect(input()).not.toHaveFocus()

      await act(async () => {
        actionsRef.current.insertTrigger()
      })
      await settle()

      expect(input()).toHaveFocus()
      expect(input().value).toBe('Hi @')
      expect(isOpen()).toBe(true)
      expect(lastCall(onOpenChange)).toEqual([true, expect.anything()])
      expect(lastCall(onOpenChange)[1].reason).toBe('imperative-action')
      expect(lastCall(onQueryChange)[1].reason).toBe('imperative-action')
    })

    it('adds a space before the trigger after a letter', async () => {
      const actionsRef = { current: null as any }
      await render(<Basic rootProps={{ defaultValue: 'Hi', actionsRef }} />)
      await focus()
      await caretAtEnd()

      await act(async () => {
        actionsRef.current.insertTrigger()
      })
      await settle()

      expect(input().value).toBe('Hi @')
      expect(isOpen()).toBe(true)
    })

    it('inserts the given trigger at the caret', async () => {
      const actionsRef = { current: null as any }
      await render(<Triggers rootProps={{ defaultValue: 'Hi there', actionsRef }} />)
      await focus()
      await moveCaret(3)

      await act(async () => {
        actionsRef.current.insertTrigger('#')
      })
      await settle()

      expect(input().value).toBe('Hi #there')
      expect(input().selectionStart).toBe(4)
      expect(isOpen()).toBe(true)
      expect(input()).toHaveAttribute('data-trigger', '#')
    })

    it('closes the popup with close()', async () => {
      const actionsRef = { current: null as any }
      await renderTyped(<Basic rootProps={{ actionsRef }} />)
      expect(isOpen()).toBe(true)

      await act(async () => {
        actionsRef.current.close()
      })
      await settle()

      expect(isOpen()).toBe(false)
    })

    it('exposes unmount()', async () => {
      const actionsRef = { current: null as any }
      await render(<Basic rootProps={{ actionsRef }} />)

      expect(typeof actionsRef.current.unmount).toBe('function')
    })
  })

  describe('composition', () => {
    it('does not refilter while composing and does at compositionend', async () => {
      await renderTyped(<Basic />, 'Hi @')
      expect(options()).toHaveLength(5)

      await compositionStart()
      await edit('Hi @al', { inputType: 'insertCompositionText', data: 'al', isComposing: true })
      expect(options()).toHaveLength(5)

      await compositionEnd('al')
      expect(options()).toEqual(['Alice', 'Alan'])
    })

    it('opens on a trigger committed by an IME', async () => {
      await render(<Basic rootProps={{ trigger: ['@', '＠'] }} />)
      await focus()

      await compositionStart()
      await edit('＠', { inputType: 'insertCompositionText', data: '＠', isComposing: true })
      await compositionEnd('＠')

      expect(isOpen()).toBe(true)
    })

    it('filters by what is typed in an Input that replaced the composing one', async () => {
      const { setProps } = await render(<Replaced field="one" />)
      const replaced = input()
      await focus()
      await compositionStart()
      await setProps({ field: 'two' })
      expect(input()).not.toBe(replaced)

      await focus()
      await type('@al')
      expect(options()).toEqual(['Alice', 'Alan'])
    })

    it('does nothing on Enter and Escape while composing', async () => {
      await renderTyped(<Basic />, 'Hi @')
      await compositionStart()
      await edit('Hi @al', { inputType: 'insertCompositionText', data: 'al', isComposing: true })

      expect(await pressKey('Enter', { isComposing: true })).toBe(true)
      expect(await pressKey('Escape', { isComposing: true })).toBe(true)

      expect(input().value).toBe('Hi @al')
      expect(isOpen()).toBe(true)
    })

    it('replaces the composed text on a pointer pick, then filters the next query and Escape closes it', async () => {
      const { user } = await renderTyped(<Basic />, 'Hi @')
      await compositionStart()
      await edit('Hi @al', { inputType: 'insertCompositionText', data: 'al', isComposing: true })

      await user.click(item('alan'))
      expect(input().value).toBe('Hi @Alan ')

      await type('@bo')
      expect(isOpen()).toBe(true)
      expect(options()).toEqual(['Bob'])

      await pressKey('Escape')
      expect(isOpen()).toBe(false)
    })
  })

  describe('status region', () => {
    it('renders the region as the Root’s last element: polite, atomic and empty', async () => {
      await render(<Basic />)

      expect(region()).toHaveAttribute('role', 'status')
      expect(region()).toHaveAttribute('aria-live', 'polite')
      expect(region()).toHaveAttribute('aria-atomic', 'true')
      expect(announced()).toBe('')
      expect(region()).not.toBe(input())
      expect(wrapper().contains(input())).toBe(true)
    })

    describe('timing', () => {
      useStatusTimers()

      it('says the count 300 ms after the popup opens', async () => {
        await render(<Basic />)
        const messages = watchRegion(region())
        await focus()

        await type('@')
        await tick(299)
        expect(messages()).toEqual([])

        await tick(1)

        expect(messages()).toEqual(['5 suggestions'])
      })

      it('says it once for a burst of typing, 300 ms after the list last changed', async () => {
        await render(<Basic />)
        const messages = watchRegion(region())
        await focus()

        await type('@')
        await tick(100)
        await type('a')
        await tick(100)
        await type('l')
        await tick(299)
        expect(messages()).toEqual([])

        await tick(1)

        expect(messages()).toEqual(['2 suggestions'])
      })

      it.each([
        { name: 'one match', text: '@bo', message: '1 suggestion' },
        { name: 'no match', text: NO_PEOPLE_MATCH, message: 'No suggestions' },
      ])('says "$message" for $name', async ({ text, message }) => {
        await render(<Basic />)
        const messages = watchRegion(region())
        await focus()

        await type(text)
        await tick(300)

        expect(messages()).toEqual([message])
      })

      it('says the inserted text without the suffix after an insertion', async () => {
        await render(<Basic />)
        const messages = watchRegion(region())
        await focus()
        await type('Hi @al')
        await tick(300)
        expect(messages()).toEqual(['2 suggestions'])

        await pressKey('Enter')
        await tick(300)

        expect(messages()).toEqual(['2 suggestions', '@Alice inserted'])
      })

      it('says nothing on a highlight', async () => {
        await render(<Basic />)
        const messages = watchRegion(region())
        await focus()
        await type('@')
        await tick(300)
        expect(messages()).toEqual(['5 suggestions'])

        await pressKey('ArrowDown')
        await pressKey('ArrowDown')
        await tick(1000)

        expect(messages()).toEqual(['5 suggestions'])
      })

      it('says nothing when the popup closes before 300 ms', async () => {
        await render(<Basic />)
        const messages = watchRegion(region())
        await focus()

        await type('@')
        await tick(100)
        await pressKey('Escape')
        await tick(1000)

        expect(messages()).toEqual([])
      })

      it('applies labels and ignores an undefined entry', async () => {
        await render(
          <Basic
            rootProps={{
              labels: {
                suggestions: (count: number) => `${count} people`,
                noSuggestions: undefined,
                inserted: (text: string) => `Mentioned ${text}`,
              },
            }}
          />,
        )
        const messages = watchRegion(region())
        await focus()

        await type('@')
        await tick(300)
        await type('zz')
        await tick(300)
        await moveCaret(0)
        await caretAtEnd()
        await type(' @al')
        await tick(300)
        await pressKey('Enter')
        await tick(300)

        expect(messages()).toEqual(['5 people', 'No suggestions', '2 people', 'Mentioned @Alice'])
      })

      it('counts the items the app renders after loading them', async () => {
        await render(<Async />)
        const messages = watchRegion(region())
        await focus()

        await type('@al')
        expect(screen.getByTestId('loading')).toBeVisible()
        await tick(100)
        expect(options()).toEqual(['Alice', 'Alan'])
        await tick(300)

        expect(messages()).toEqual(['2 suggestions'])
      })
    })
  })

  describe('state', () => {
    it('passes the Root state to the parts’ className functions', async () => {
      const inputClassName = vi.fn(() => 'input')
      const popupClassName = vi.fn(() => 'popup')
      await renderTyped(
        <Basic
          inputProps={{ className: inputClassName }}
          popupProps={{ className: popupClassName }}
        />,
      )

      for (const spy of [inputClassName, popupClassName]) {
        expect(lastCall(spy)[0]).toEqual(
          expect.objectContaining({
            value: 'Hi @al',
            query: query('@', 'al', 3),
            trigger: '@',
            open: true,
            disabled: false,
            readOnly: false,
            required: false,
          }),
        )
      }
    })

    it('passes the Root state to the List’s className function', async () => {
      const listClassName = vi.fn(() => 'list')
      await renderTyped(<Basic listProps={{ className: listClassName }} />)

      expect(options()).toEqual(['Alice', 'Alan'])
      expect(lastCall(listClassName)[0]).toEqual(
        expect.objectContaining({
          value: 'Hi @al',
          query: query('@', 'al', 3),
          trigger: '@',
          open: true,
        }),
      )
    })

    it('has no query and no trigger in the state while closed', async () => {
      const inputClassName = vi.fn(() => 'input')
      await render(
        <Basic rootProps={{ defaultValue: 'Hi' }} inputProps={{ className: inputClassName }} />,
      )

      expect(lastCall(inputClassName)[0]).toEqual(
        expect.objectContaining({ value: 'Hi', query: null, trigger: null, open: false }),
      )
    })
  })

  describe('value', () => {
    it('starts from defaultValue and reports typing with input-change', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ defaultValue: 'Hi', onValueChange }} />)
      expect(input().value).toBe('Hi')
      await focus()
      await caretAtEnd()

      await type('!')

      expect(lastCall(onValueChange)[0]).toBe('Hi!')
      expect(lastCall(onValueChange)[1].reason).toBe('input-change')
    })

    it('writes a controlled value to the field', async () => {
      const { user } = await render(<Controlled initial="Hi @al" />)
      expect(input().value).toBe('Hi @al')

      await user.click(button('Clear'))

      expect(input().value).toBe('')
    })

    it('keeps the caret when a controlled change leaves the text before it unchanged', async () => {
      await render(<Controlled initial="Hi bye" />)
      await focus()
      await moveCaret(3)

      await type('@')

      expect(input().value).toBe('Hi @bye')
      expect(input().selectionStart).toBe(4)
      expect(isOpen()).toBe(true)
    })

    it('inserts into a controlled value', async () => {
      const onValueChange = vi.fn()
      await render(<Controlled rootProps={{ onValueChange }} />)
      await focus()
      await type('Hi @al')

      await pressKey('Enter')

      expect(input().value).toBe('Hi @Alice ')
      expect(lastCall(onValueChange)[1].reason).toBe('item-press')
    })
  })

  describe('form and field', () => {
    it('submits the text under its name', async () => {
      const onSubmit = vi.fn((event: Event) => event.preventDefault())
      const { user } = await render(<SingleLine onSubmit={onSubmit} />)
      await focus()
      await type('Hi @al')
      await pressKey('Enter')

      await user.click(button('Send'))

      const form = screen.getByTestId('form') as HTMLFormElement
      expect(onSubmit).toHaveBeenCalledTimes(1)
      expect(new FormData(form).get('comment')).toBe('Hi @Alice ')
    })

    it('submits a single-line form on Enter while closed', async () => {
      const onSubmit = vi.fn((event: Event) => event.preventDefault())
      const { user } = await render(<SingleLine onSubmit={onSubmit} />)
      await user.click(input())
      await user.keyboard('Hi')
      expect(isOpen()).toBe(false)

      await user.keyboard('{Enter}')

      expect(onSubmit).toHaveBeenCalledTimes(1)
    })

    it('restores defaultValue on a form reset and ends the query', async () => {
      const onValueChange = vi.fn()
      const onQueryChange = vi.fn()
      await render(<InField rootProps={{ defaultValue: 'Hi', onValueChange, onQueryChange }} />)
      await focus()
      await caretAtEnd()
      await type(' @al')
      expect(isOpen()).toBe(true)

      await act(async () => {
        ;(screen.getByTestId('form') as HTMLFormElement).reset()
      })
      await afterReset()
      await settle()

      expect(input().value).toBe('Hi')
      expect(isOpen()).toBe(false)
      expect(lastCall(onValueChange)).toEqual(['Hi', expect.anything()])
      expect(lastCall(onValueChange)[1].reason).toBe('none')
      expect(lastCall(onQueryChange)[0]).toBe(null)
      expect(lastCall(onQueryChange)[1].reason).toBe('none')
      expect(input()).toHaveFocus()
    })

    it('keeps the value when an ancestor calls preventDefault()', async () => {
      const onValueChange = vi.fn()
      await render(<InField rootProps={{ defaultValue: 'Hi', onValueChange }} />)
      await focus()
      await caretAtEnd()
      await type(' @al')
      expect(isOpen()).toBe(true)
      onValueChange.mockClear()

      const reset = () => act(async () => (screen.getByTestId('form') as HTMLFormElement).reset())
      expect(await cancelledReset(reset)).toBe(1)

      expect(input().value).toBe('Hi @al')
      expect(isOpen()).toBe(true)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('is named by the Field’s label', async () => {
      await render(<InField />)

      expect(screen.getByRole('textbox', { name: 'Comment' })).toBe(input())
      expect(screen.getByTestId('label')).toHaveAttribute('for', input().id)
    })

    it('puts name, form, id and required on the field', async () => {
      await render(
        <Basic
          rootProps={{ name: 'comment', form: 'other-form', id: 'my-field', required: true }}
        />,
      )

      expect(input()).toHaveAttribute('name', 'comment')
      expect(input()).toHaveAttribute('form', 'other-form')
      expect(input()).toHaveAttribute('id', 'my-field')
      expect(input()).toBeRequired()
      expect(input()).toHaveAttribute('data-required')
    })

    it('marks a required field emptied by the person invalid after blur in a Field validating on blur', async () => {
      await render(
        <InField rootProps={{ required: true }} fieldProps={{ validationMode: 'onBlur' }} />,
      )
      await focus()
      await type('a')
      await deleteBackward()
      expect(input().value).toBe('')
      expect(input()).not.toHaveAttribute('data-invalid')

      await focus(button('After'))

      expect(input()).toHaveAttribute('data-invalid')
      expect(input()).toHaveAttribute('aria-invalid', 'true')
    })

    it('sets the Field states on the field: focused, filled, dirty, touched', async () => {
      await render(<InField />)
      await focus()
      expect(input()).toHaveAttribute('data-focused')

      await type('Hi')
      await focus(button('After'))

      expect(input()).toHaveAttribute('data-filled')
      expect(input()).toHaveAttribute('data-dirty')
      expect(input()).toHaveAttribute('data-touched')
    })

    it.each([
      { name: 'disabled', prop: 'disabled', attribute: 'data-disabled' },
      { name: 'readOnly', prop: 'readOnly', attribute: 'data-readonly' },
    ])('opens nothing when $name', async ({ prop, attribute }) => {
      const onOpenChange = vi.fn()
      await render(<Basic rootProps={{ [prop]: true, onOpenChange }} />)

      expect(input()).toHaveAttribute(attribute)
      await edit('Hi @', { data: '@' })

      expect(isOpen()).toBe(false)
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('puts disabled and readOnly on the element', async () => {
      const { setProps } = await render(<Basic rootProps={{ disabled: true }} />)
      expect(input()).toBeDisabled()

      await setProps({ rootProps: { readOnly: true } })

      expect(input()).not.toBeDisabled()
      expect(input()).toHaveAttribute('readonly')
    })

    it('takes disabled from the Field', async () => {
      await render(<InField fieldProps={{ disabled: true }} />)

      expect(input()).toBeDisabled()
    })
  })

  describe('dev checks', () => {
    it('logs one error without an Input', async () => {
      await expect(async () => {
        await render(<Basic noInput />)
      }).toErrorDev(
        'Base UI: MentionInput.Root has no MentionInput.Input. The mentions have no field to read ' +
          'from. Render one MentionInput.Input inside MentionInput.Root.',
      )
    })

    it('logs one error with two Inputs', async () => {
      await expect(async () => {
        await render(<Basic secondInput />)
      }).toErrorDev(
        'Base UI: MentionInput.Root has more than one MentionInput.Input. Only the first is read, ' +
          'so the others open no suggestions. Render one MentionInput.Input per MentionInput.Root.',
      )
    })

    it('logs the check once per Root, not on a later render', async () => {
      let rendered: any
      await expect(async () => {
        rendered = await render(<Basic noInput />)
      }).toErrorDev(/no MentionInput\.Input/)

      await expect(async () => {
        await rendered.setProps({ rootProps: { defaultValue: 'Again' } })
        await settle()
      }).not.toErrorDev()
    })

    it('logs one error when `value` switches between controlled and uncontrolled', async () => {
      const { setProps } = await render(<Basic rootProps={{ value: 'Hi' }} />)

      await expect(async () => {
        await setProps({ rootProps: { value: undefined } })
        await settle()
      }).toErrorDev(
        /^Base UI: A component is changing the controlled value state of MentionInput to be uncontrolled\./,
      )

      await expect(async () => {
        await setProps({ rootProps: { value: 'Again' } })
        await settle()
      }).not.toErrorDev()
    })

    it('warns when the Input has no accessible name', async () => {
      await expect(async () => {
        await render(<Basic noLabel />)
        await settle()
      }).toWarnDev(/^Base UI: /)
    })

    it('does not warn when the Input is named', async () => {
      await expect(async () => {
        await render(<Basic />)
        await settle()
      }).not.toWarnDev()
    })
  })

  describe('server rendering', () => {
    it('renders the field with its value and ARIA, no popup and an empty status', async () => {
      const { container } = await renderToString(<Server />)
      const field = container.querySelector('[data-testid="input"]') as HTMLTextAreaElement
      const serverWrapper = container.querySelector('[data-testid="wrapper"]') as HTMLElement

      expect(field.tagName).toBe('TEXTAREA')
      expect(field.value).toBe('Hi @al')
      expect(field).toHaveAttribute('aria-autocomplete', 'list')
      expect(field).toHaveAttribute('aria-haspopup', 'listbox')
      expect(field).not.toHaveAttribute('role')
      expect(field).not.toHaveAttribute('aria-controls')
      expect(field).not.toHaveAttribute('aria-activedescendant')
      expect(field).not.toHaveAttribute('aria-expanded')
      expect(document.querySelector('[role="listbox"]')).toBe(null)
      expect(serverWrapper.lastElementChild).toHaveAttribute('role', 'status')
      expect(serverWrapper.lastElementChild!.textContent).toBe('')
      expect(renderedAttributeNames(field)).not.toContain('data-popup-open')

      const draft = '\nHi @al'
      const next = await renderToString(<Server rootProps={{ defaultValue: draft }} />)
      expect(next.container.querySelector('textarea')!.value).toBe(draft)
    })

    it('hydrates without a warning or an error', async () => {
      const { hydrate } = await renderToString(<Server />)

      await expect(async () => {
        await expect(hydrate).not.toErrorDev()
      }).not.toWarnDev()
    })

    it('opens after hydration', async () => {
      const { hydrate } = await renderToString(<Server />)
      await act(async () => {
        await hydrate()
      })
      await focus()
      await caretAtEnd()

      await type('i')

      expect(isOpen()).toBe(true)
      expect(options()).toEqual(['Alice'])
      // Chromium blurs a focused element when the hydrated container is removed after the test.
      await focus(button('Before'))
    })
  })

  describe.skipIf(isJSDOM)('real keyboard (Chromium)', () => {
    it('opens on typed keys, inserts on Enter, and the undo shortcut restores the query without opening', async () => {
      const onOpenChange = vi.fn()
      await render(<Basic rootProps={{ onOpenChange }} />)
      await focus()

      await keyboard('Hi @al')
      expect(isOpen()).toBe(true)
      expect(options()).toEqual(['Alice', 'Alan'])

      await keyboard('{Enter}')
      expect(input().value).toBe('Hi @Alice ')
      expect(isOpen()).toBe(false)

      await keyboard(`{${undoModifier()}>}z{/${undoModifier()}}`)

      expect(input().value).toBe('Hi @al')
      expect(isOpen()).toBe(false)
      expect(values(onOpenChange)).toEqual([true, false])
    })

    it('keeps a dismissed query closed while typing, and Backspace never opens', async () => {
      await render(<Basic />)
      await focus()

      await keyboard('@a')
      await keyboard('{Escape}')
      expect(isOpen()).toBe(false)
      await keyboard('l')
      expect(isOpen()).toBe(false)

      await keyboard(' {Backspace}')
      expect(input().value).toBe('@al')
      expect(isOpen()).toBe(false)
    })

    it('closes when ArrowLeft moves the caret out of the query', async () => {
      await render(<Basic rootProps={{ defaultValue: 'Hi ' }} />)
      await focus()
      await caretAtEnd()
      await keyboard('@a')
      expect(isOpen()).toBe(true)

      await keyboard('{ArrowLeft}{ArrowLeft}')

      await waitFor(() => {
        expect(isOpen()).toBe(false)
      })
    })
  })

  describe.skipIf(isJSDOM)('anchor (Chromium)', () => {
    it('places the popup under the trigger on a wrapped second line', async () => {
      await render(
        <Basic
          rootProps={{ defaultValue: 'aaaa aaaa aaaa aaaa aaaa ' }}
          inputProps={{ style: FIELD_STYLE }}
          popupProps={{ style: POPUP_STYLE }}
        />,
      )
      await focus()
      await caretAtEnd()
      await type('@')
      await waitForPositioned(positioner())
      const expected = triggerRect(25)
      expect(expected.top - input().getBoundingClientRect().top).toBeGreaterThanOrEqual(19)

      const actual = positioner().getBoundingClientRect()

      near(actual.top, expected.bottom)
      near(actual.left, expected.left)
    })

    it('places the popup under the trigger after the field scrolled', async () => {
      await render(
        <Basic
          rootProps={{ defaultValue: 'a\nb\n\nc\nd' }}
          inputProps={{ style: FIELD_STYLE }}
          popupProps={{ style: POPUP_STYLE }}
        />,
      )
      await focus()
      await moveCaret(4)
      await type('@')
      await scrollField(20)
      await waitForPositioned(positioner())
      const field = input().getBoundingClientRect()
      const expected = triggerRect(4)
      expect(expected.top - field.top).toBeGreaterThanOrEqual(19)
      expect(field.bottom - expected.bottom).toBeGreaterThanOrEqual(19)

      const actual = positioner().getBoundingClientRect()

      near(actual.top, expected.bottom)
      near(actual.left, expected.left)
    })

    it('aligns the popup’s right edge to the trigger’s in RTL', async () => {
      await render(
        <DirectionProvider direction="rtl">
          <Basic
            rootProps={{ defaultValue: 'abc ' }}
            inputProps={{ style: FIELD_STYLE, dir: 'rtl' }}
            popupProps={{ style: POPUP_STYLE }}
          />
        </DirectionProvider>,
      )
      await focus()
      await caretAtEnd()
      await type('@')
      await waitForPositioned(positioner())
      const expected = triggerRect(4)

      const actual = positioner().getBoundingClientRect()

      near(actual.top, expected.bottom)
      near(actual.right, expected.right)
    })

    it('keeps the popup beside the field when the trigger is scrolled out of view', async () => {
      await render(
        <Basic
          rootProps={{ defaultValue: '\n\n\n\n\n\n' }}
          inputProps={{ style: FIELD_STYLE }}
          popupProps={{ style: POPUP_STYLE }}
        />,
      )
      await focus()
      await moveCaret(0)
      await type('@al')
      await scrollField(60)
      const field = input().getBoundingClientRect()
      expect(triggerRect(0).bottom).toBeLessThan(field.top)

      await waitForPositioned(positioner())
      const actual = positioner().getBoundingClientRect()

      expect(actual.top).toBeGreaterThanOrEqual(field.top - 1)
      expect(actual.top).toBeLessThanOrEqual(field.bottom + 1)
    })

    it('moves the popup when the field scrolls', async () => {
      await render(
        <Basic
          rootProps={{ defaultValue: '\n\n\n\n\n\n' }}
          inputProps={{ style: FIELD_STYLE }}
          popupProps={{ style: POPUP_STYLE }}
        />,
      )
      await focus()
      await moveCaret(2)
      await type('@')
      await scrollField(0)
      await waitForPositioned(positioner())
      const before = positioner().getBoundingClientRect().top
      near(before, input().getBoundingClientRect().top + 60)

      await scrollField(20)

      await waitFor(() => {
        near(positioner().getBoundingClientRect().top, before - 20)
      })
    })
  })
})
