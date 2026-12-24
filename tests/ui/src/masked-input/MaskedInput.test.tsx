import * as React from 'react'
import { scratchElements } from '../neutral/formattedInput'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, screen, waitFor } from '@mui/internal-test-utils'
import { Field } from '@base-ui/react/field'
import { cancelledReset, realClick } from '../neutral/formReset'
import {
  ArrayMask,
  BlurFormat,
  Card,
  Code,
  Disabled,
  Formatted,
  InForm,
  MaskedFixture,
  MaskedInput,
  Phone,
  PhoneControlled,
  Plate,
  Required,
  Rtl,
  Tel,
  Toggled,
  Two,
  Unstable,
  afterTasks,
  beforeInput,
  blur,
  byTestId,
  caretAtEnd,
  cardMask,
  composition,
  createUnstableMask,
  description,
  details,
  dispatchBeforeInput,
  edit,
  editPastUndoLimit,
  entries,
  field,
  focus,
  form,
  guide,
  hidden,
  input,
  inputOnly,
  keyDown,
  label,
  paste,
  ported,
  pressDelete,
  reasons,
  redoKeys,
  remainingPart,
  resetForm,
  root,
  select,
  selection,
  setNativeValue,
  settle,
  textStart,
  textWidth,
  tick,
  transferOf,
  typeKeys,
  typedPart,
  undoKeys,
  useWarningClock,
  values,
} from './fixtures'

const platformState = vi.hoisted(() => ({ android: false, apple: false }))

vi.mock('../../../../packages/ui-utils/src/platform/index.ts', async (importOriginal) => {
  const actual = await importOriginal<any>()
  return {
    platform: {
      ...actual.platform,
      os: {
        ...actual.platform.os,
        get android() {
          return platformState.android
        },
        get mac() {
          return platformState.apple
        },
        get ios() {
          return false
        },
        get apple() {
          return platformState.apple
        },
        get windows() {
          return false
        },
        get linux() {
          return !platformState.android && !platformState.apple
        },
      },
    },
  }
})

const PHONE_FULL = '5551234567'
const PHONE_TEXT = '(555) 123-4567'
const PHONE_PREFIXES = Array.from({ length: 10 }, (_, index) => PHONE_FULL.slice(0, index + 1))
const PHONE_TEXTS = [
  '(5',
  '(55',
  '(555',
  '(555) 1',
  '(555) 12',
  '(555) 123',
  '(555) 123-4',
  '(555) 123-45',
  '(555) 123-456',
  PHONE_TEXT,
]
const VISA = '4111111111111111'
const AMEX = '378282246310005'
const AMEX_TEXT = '3782 822463 10005'

const TYPE_REFUSED = /^(?=[^]*MaskedInput\.Input)(?=[^]*\btype\b)(?=[^]*\bemail\b)/
const inputPropWarning = (prop: string) =>
  new RegExp(`^(?=[^]*MaskedInput\\.Input)(?=[^]*MaskedInput\\.Root)(?=[^]*\\b${prop}\\b)`)
const NO_SLOT = /^(?=[^]*MaskedInput\.Root)(?=[^]*\bmask\b)(?=[^]*\bslots?\b)/
const TOKEN_FLAG = /^(?=[^]*MaskedInput\.Root)(?=[^]*\btokens?\b)(?=[^]*#)(?=[^]*\bflags?\b)/
const UNSETTLED_MASK = /^(?=[^]*MaskedInput\.Root)(?=[^]*\bmask\b)(?=[^]*\bpass(?:es)?\b)/
const UNHANDLED_VALUE = /^(?=[^]*MaskedInput\.Root)(?=[^]*onValueChange)(?=[^]*readOnly)/

async function flushWarnings() {
  await tick(50)
}

function expectCollapsed(element: HTMLInputElement) {
  expect(element.selectionStart).toBe(element.selectionEnd)
}

const guideStates = (element: HTMLElement) =>
  ['data-complete', 'data-filled', 'data-focused'].map((name) => element.hasAttribute(name))

async function clickWithoutFocus(element: HTMLElement) {
  await act(async () => {
    element.click()
  })
}

describe.skipIf(!ported)('<MaskedInput />', () => {
  const { render, renderToString } = createRenderer()
  const { outsideForm, plainInput, cleanup } = scratchElements()

  afterEach(() => {
    platformState.android = false
    platformState.apple = false
    cleanup()
  })

  describe('markup', () => {
    it('renders the Input as a text input with no role, aria-placeholder, name, required, pattern or placeholder', async () => {
      await render(<Phone />)

      expect(input().tagName).toBe('INPUT')
      expect(input()).toHaveAttribute('type', 'text')
      for (const name of [
        'role',
        'aria-placeholder',
        'name',
        'required',
        'pattern',
        'placeholder',
      ]) {
        expect(input()).not.toHaveAttribute(name)
      }
    })

    it('names the Input "Phone number" by Field.Label and describes it by the Description', async () => {
      await render(<Phone />)

      expect(input().id).not.toBe('')
      expect(screen.getByRole('textbox', { name: 'Phone number' })).toBe(input())
      expect(label()).toHaveAttribute('for', input().id)
      expect(input().getAttribute('aria-labelledby')?.split(' ')).toContain(label().id)
      expect(input().getAttribute('aria-describedby')?.split(' ')).toContain(description().id)
    })

    it('derives inputmode: numeric for Phone and the array mask, text for Plate, and an app inputMode wins', async () => {
      await render(<Phone />)
      await render(<ArrayMask suffix="-array" />)
      await render(<Plate suffix="-plate" />)
      await render(<Phone suffix="-app" inputProps={{ inputMode: 'tel' }} />)

      expect(input()).toHaveAttribute('inputmode', 'numeric')
      expect(input('-array')).toHaveAttribute('inputmode', 'numeric')
      expect(input('-plate')).toHaveAttribute('inputmode', 'text')
      expect(input('-app')).toHaveAttribute('inputmode', 'tel')
    })

    it('writes autocapitalize="off", autocorrect="off" and spellcheck="false", "characters" for Plate, and the app values win', async () => {
      await render(<Phone />)
      await render(<Plate suffix="-plate" />)
      await render(
        <Phone
          suffix="-app"
          inputProps={{ autoCapitalize: 'words', autoCorrect: 'on', spellCheck: true }}
        />,
      )

      expect(input()).toHaveAttribute('autocapitalize', 'off')
      expect(input()).toHaveAttribute('autocorrect', 'off')
      expect(input()).toHaveAttribute('spellcheck', 'false')
      expect(input('-plate')).toHaveAttribute('autocapitalize', 'characters')
      expect(input('-app')).toHaveAttribute('autocapitalize', 'words')
      expect(input('-app')).toHaveAttribute('autocorrect', 'on')
      expect(input('-app')).toHaveAttribute('spellcheck', 'true')
    })

    it('renders the hidden input as the Root’s last child with its type, tabindex, aria-hidden, name and pattern', async () => {
      await render(<Phone />)
      const last = root().lastElementChild as HTMLInputElement

      expect(last).not.toBe(input())
      expect(last.tagName).toBe('INPUT')
      expect(last).toHaveAttribute('type', 'text')
      expect(last).toHaveAttribute('tabindex', '-1')
      expect(last).toHaveAttribute('aria-hidden', 'true')
      expect(last).toHaveAttribute('name', 'phone')
      expect(last).toHaveAttribute('pattern', '(?:\\d){10}')
    })

    it('renders the Guide aria-hidden with no role and its two spans, the whole template while empty', async () => {
      await render(<Phone />)

      expect(guide().tagName).toBe('SPAN')
      expect(guide()).toHaveAttribute('aria-hidden', 'true')
      expect(guide()).not.toHaveAttribute('role')
      expect(
        Array.from(guide().children).map((child) => [
          child.tagName,
          child.hasAttribute('data-typed'),
          child.hasAttribute('data-remaining'),
        ]),
      ).toEqual([
        ['SPAN', true, false],
        ['SPAN', false, true],
      ])
      expect(typedPart().textContent).toBe('')
      expect(remainingPart().textContent).toBe('(___) ___-____')
    })

    it('draws the typed text hidden and the rest of the template after typing 555', async () => {
      await render(<Phone />)
      await focus(input())

      await typeKeys(input(), '555')

      expect(typedPart().textContent).toBe('(555')
      expect(typedPart().style.visibility).toBe('hidden')
      expect(remainingPart().textContent).toBe(') ___-____')
    })

    it('draws placeholderChar in the Guide and never in the Input', async () => {
      await render(<Phone rootProps={{ placeholderChar: '#' }} />)
      expect(remainingPart().textContent).toBe('(###) ###-####')
      await focus(input())

      await typeKeys(input(), '555')

      expect(input().value).toBe('(555')
      expect(remainingPart().textContent).toBe(') ###-####')
    })

    it('keeps type="tel" on Tel', async () => {
      await render(<Tel />)

      expect(input()).toHaveAttribute('type', 'tel')
    })

    it('puts aria-required on the Input and required on the hidden input only when Required', async () => {
      await render(<Required />)

      expect(input()).toHaveAttribute('aria-required', 'true')
      expect(input()).not.toHaveAttribute('required')
      expect(hidden()).toHaveAttribute('required')
    })
  })

  describe('typing and literals', () => {
    it('shows (555) 123-4567 after typing 5551234567, with one onValueChange per digit', async () => {
      const onValueChange = vi.fn()
      await render(<Phone rootProps={{ onValueChange }} />)
      await focus(input())

      await typeKeys(input(), PHONE_FULL)

      expect(input().value).toBe(PHONE_TEXT)
      expect(values(onValueChange)).toEqual(PHONE_PREFIXES)
      expect(reasons(onValueChange)).toEqual(PHONE_PREFIXES.map(() => 'input-change'))
      expect(onValueChange.mock.calls.map((call) => call[1].formattedValue)).toEqual(PHONE_TEXTS)
      expect(onValueChange.mock.calls.map((call) => call[1].complete)).toEqual(
        PHONE_PREFIXES.map((_, index) => index === 9),
      )
      expect(hidden().value).toBe(PHONE_FULL)
    })

    it('appends no trailing literal: after 555 the text is (555', async () => {
      await render(<Phone />)
      await focus(input())

      await typeKeys(input(), '555')

      expect(input().value).toBe('(555')
    })

    it('brings the leading literal with the first digit', async () => {
      await render(<Phone />)
      await focus(input())
      expect(input().value).toBe('')

      await typeKeys(input(), '5')

      expect(input().value).toBe('(5')
    })

    it('changes nothing for a letter, prevents its beforeinput and reports (555a to onValueInvalid', async () => {
      const onValueChange = vi.fn()
      const onValueInvalid = vi.fn()
      await render(<Phone rootProps={{ defaultValue: '555', onValueChange, onValueInvalid }} />)
      await focus(input())
      await caretAtEnd(input())

      const prevented = await typeKeys(input(), 'a')

      expect(prevented).toEqual([true])
      expect(input().value).toBe('(555')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onValueInvalid).toHaveBeenCalledTimes(1)
      expect(onValueInvalid.mock.calls[0][0]).toBe('(555a')
      expect(details(onValueInvalid).reason).toBe('input-change')
    })

    it('consumes ) typed after (555 without a change or a report', async () => {
      const onValueChange = vi.fn()
      const onValueInvalid = vi.fn()
      await render(<Phone rootProps={{ defaultValue: '555', onValueChange, onValueInvalid }} />)
      await focus(input())
      await caretAtEnd(input())

      await typeKeys(input(), ')')

      expect(input().value).toBe('(555')
      expect(selection(input())).toEqual([4, 4])
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onValueInvalid).not.toHaveBeenCalled()
    })

    it('gives the same value for (555) 123-4567 typed with its punctuation, with no onValueInvalid', async () => {
      const onValueChange = vi.fn()
      const onValueInvalid = vi.fn()
      await render(<Phone rootProps={{ onValueChange, onValueInvalid }} />)
      await focus(input())

      await typeKeys(input(), PHONE_TEXT)

      expect(input().value).toBe(PHONE_TEXT)
      expect(values(onValueChange).at(-1)).toBe(PHONE_FULL)
      expect(onValueInvalid).not.toHaveBeenCalled()
    })

    it('shifts the rest right for a digit typed after (55', async () => {
      await render(<Phone rootProps={{ defaultValue: '5551' }} />)
      expect(input().value).toBe('(555) 1')
      await focus(input())
      await select(input(), 3)

      await typeKeys(input(), '9')

      expect(input().value).toBe('(559) 51')
      expect(hidden().value).toBe('55951')
    })

    it('rejects a digit typed in the middle of a full value as a whole', async () => {
      const onValueChange = vi.fn()
      const onValueInvalid = vi.fn()
      await render(
        <Phone rootProps={{ defaultValue: PHONE_FULL, onValueChange, onValueInvalid }} />,
      )
      await focus(input())
      await select(input(), 3)

      const prevented = await typeKeys(input(), '9')

      expect(prevented).toEqual([true])
      expect(input().value).toBe(PHONE_TEXT)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onValueInvalid).toHaveBeenCalledTimes(1)
    })

    it('rejects an insertion in Plate whose shift would move a letter into a digit slot', async () => {
      const onValueChange = vi.fn()
      const onValueInvalid = vi.fn()
      await render(<Plate rootProps={{ defaultValue: 'ABC12', onValueChange, onValueInvalid }} />)
      expect(input().value).toBe('ABC-12')
      await focus(input())
      await select(input(), 0)

      const prevented = await typeKeys(input(), 'X')

      expect(prevented).toEqual([true])
      expect(input().value).toBe('ABC-12')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onValueInvalid).toHaveBeenCalledTimes(1)
    })

    it('replaces a selection over 123 with the typed digit', async () => {
      await render(<Phone rootProps={{ defaultValue: PHONE_FULL }} />)
      await focus(input())
      await select(input(), 6, 9)

      await typeKeys(input(), '9')

      expect(hidden().value).toBe('55594567')
      expect(input().value).toBe('(555) 945-67')
    })

    it('takes full-width and Arabic-Indic digits as 555', async () => {
      await render(<Phone />)
      await render(<Phone suffix="-arabic" />)
      await focus(input())
      await typeKeys(input(), '５５５')
      await focus(input('-arabic'))
      await typeKeys(input('-arabic'), '٥٥٥')

      expect(hidden().value).toBe('555')
      expect(input().value).toBe('(555')
      expect(hidden('-arabic').value).toBe('555')
      expect(input('-arabic').value).toBe('(555')
    })

    it('gives ABC-1234 for abc1234 typed into Plate', async () => {
      await render(<Plate />)
      await focus(input())

      await typeKeys(input(), 'abc1234')

      expect(input().value).toBe('ABC-1234')
      expect(hidden().value).toBe('ABC1234')
    })
  })

  describe('deletion', () => {
    it('removes the last digit of (555) 1 with Backspace, reason input-clear', async () => {
      const onValueChange = vi.fn()
      await render(<Phone rootProps={{ defaultValue: '5551', onValueChange }} />)
      await focus(input())
      await caretAtEnd(input())

      await pressDelete(input(), 'Backspace')

      expect(input().value).toBe('(555')
      expect(values(onValueChange)).toEqual(['555'])
      expect(reasons(onValueChange)).toEqual(['input-clear'])
    })

    it('deletes the digit before the literal with Backspace right after ") " and shifts the rest left', async () => {
      await render(<Phone rootProps={{ defaultValue: '5551234' }} />)
      expect(input().value).toBe('(555) 123-4')
      await focus(input())
      await select(input(), 6)

      await pressDelete(input(), 'Backspace')

      expect(hidden().value).toBe('551234')
      expect(input().value).toBe('(551) 234')
      expect(selection(input())).toEqual([3, 3])
    })

    it('deletes the next digit with Delete right before a literal', async () => {
      await render(<Phone rootProps={{ defaultValue: '5551234' }} />)
      await focus(input())
      await select(input(), 4)

      await pressDelete(input(), 'Delete')

      expect(hidden().value).toBe('555234')
      expect(input().value).toBe('(555) 234')
    })

    it('changes nothing for Backspace at the start and still prevents it', async () => {
      const onValueChange = vi.fn()
      await render(<Phone rootProps={{ defaultValue: '555', onValueChange }} />)
      await focus(input())
      await select(input(), 0)

      const prevented = await pressDelete(input(), 'Backspace')

      expect(prevented).toBe(true)
      expect(input().value).toBe('(555')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('empties the text when Backspace removes the last digit (no orphan literal)', async () => {
      await render(<Phone rootProps={{ defaultValue: '5' }} />)
      expect(input().value).toBe('(5')
      await focus(input())
      await caretAtEnd(input())

      await pressDelete(input(), 'Backspace')

      expect(input().value).toBe('')
      expect(hidden().value).toBe('')
    })

    it('removes nothing for a selection of only ") " and collapses the caret to its start', async () => {
      const onValueChange = vi.fn()
      await render(<Phone rootProps={{ defaultValue: '5551234', onValueChange }} />)
      await focus(input())
      await select(input(), 4, 6)

      await pressDelete(input(), 'Backspace')

      expect(input().value).toBe('(555) 123-4')
      expect(selection(input())).toEqual([4, 4])
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('removes the digits of a selection over digits and literals', async () => {
      await render(<Phone rootProps={{ defaultValue: PHONE_FULL }} />)
      await focus(input())
      await select(input(), 3, 7)

      await pressDelete(input(), 'Backspace')

      expect(hidden().value).toBe('55234567')
      expect(input().value).toBe('(552) 345-67')
    })

    it('removes 45 with deleteWordBackward at the end of (555) 123-45', async () => {
      await render(<Phone rootProps={{ defaultValue: '55512345' }} />)
      expect(input().value).toBe('(555) 123-45')
      await focus(input())
      await caretAtEnd(input())

      await edit(input(), 'deleteWordBackward')

      expect(hidden().value).toBe('555123')
      expect(input().value).toBe('(555) 123')
    })

    it('removes every digit before the caret with deleteSoftLineBackward', async () => {
      await render(<Phone rootProps={{ defaultValue: '5551234' }} />)
      await focus(input())
      await select(input(), 6)

      await edit(input(), 'deleteSoftLineBackward')

      expect(hidden().value).toBe('1234')
      expect(input().value).toBe('(123) 4')
    })

    it('drops the tail characters that no longer fit after a deletion in Plate, with no onValueInvalid', async () => {
      const onValueChange = vi.fn()
      const onValueInvalid = vi.fn()
      await render(<Plate rootProps={{ defaultValue: 'ABC12', onValueChange, onValueInvalid }} />)
      await focus(input())
      await select(input(), 2)

      await pressDelete(input(), 'Backspace')

      expect(values(onValueChange)).toEqual(['AC'])
      expect(input().value).toBe('AC')
      expect(onValueInvalid).not.toHaveBeenCalled()
    })
  })

  describe('caret', () => {
    it('collapses the caret right after each typed digit', async () => {
      await render(<Phone />)
      await focus(input())
      const carets: Array<Array<number | null>> = []

      for (const digit of '5551') {
        await typeKeys(input(), digit)
        carets.push(selection(input()))
      }

      expect(carets).toEqual([
        [2, 2],
        [3, 3],
        [4, 4],
        [7, 7],
      ])
    })

    it('never places the caret past a following literal after an insertion', async () => {
      await render(<Phone rootProps={{ defaultValue: '5551234' }} />)
      await focus(input())
      await select(input(), 3)

      await typeKeys(input(), '9')

      expect(input().value).toBe('(559) 512-34')
      expect(selection(input())).toEqual([4, 4])
    })

    it('leaves the selection where focus by Tab, by Field.Label and by focus() puts it', async () => {
      const { user } = await render(
        <div>
          <Phone rootProps={{ defaultValue: '5551' }} />
          <Field.Root>
            <Field.Label data-testid="probe-label">Probe</Field.Label>
            <Field.Control data-testid="probe-input" defaultValue="(555) 1" />
          </Field.Root>
        </div>,
      )
      const probe = byTestId('probe-input') as HTMLInputElement
      await select(probe, 2)
      await user.click(byTestId('probe-label'))
      expect(probe).toHaveFocus()
      const labelSelection = selection(probe)
      await focus(byTestId('before'))

      await user.keyboard('{Tab}')
      expect(input()).toHaveFocus()
      expect(selection(input())).toEqual([0, input().value.length])

      await focus(byTestId('after'))
      await select(input(), 2)
      await user.click(label())
      expect(input()).toHaveFocus()
      expect(selection(input())).toEqual(labelSelection)

      await focus(byTestId('after'))
      await select(input(), 2)
      await focus(input())
      expect(selection(input())).toEqual([2, 2])
    })

    it('keeps a selection the app set inside a literal before focus', async () => {
      await render(<Phone rootProps={{ defaultValue: PHONE_FULL }} />)
      await select(input(), 5)

      await focus(input())

      expect(selection(input())).toEqual([5, 5])
    })

    it('sets the caret in the same task as the value', async () => {
      await render(<Phone rootProps={{ defaultValue: '555' }} />)
      await focus(input())
      await select(input(), 2)
      let observed: Array<string | number | null> = []

      await act(async () => {
        dispatchBeforeInput(input(), 'insertText', { data: '9' })
        observed = [input().value, input().selectionStart, input().selectionEnd]
      })

      expect(observed).toEqual(['(595) 5', 3, 3])
    })

    it('collapses the selection after every edit, typing included', async () => {
      await render(<Phone rootProps={{ defaultValue: PHONE_FULL }} />)
      await focus(input())

      await select(input(), 1, 3)
      await typeKeys(input(), '9')
      expectCollapsed(input())
      await select(input(), 6, 9)
      await paste(input(), '0')
      expectCollapsed(input())
      await select(input(), 1, 4)
      await pressDelete(input(), 'Backspace')
      expectCollapsed(input())
      await select(input(), 2, 5)
      await edit(input(), 'deleteWordBackward')
      expectCollapsed(input())
    })

    it('keeps the caret after a digit typed in the middle of PhoneControlled once it renders again', async () => {
      await render(<PhoneControlled initial="5551234" />)
      await focus(input())
      await select(input(), 3)

      await typeKeys(input(), '9')
      await settle()

      expect(input().value).toBe('(559) 512-34')
      expect(selection(input())).toEqual([4, 4])
    })
  })

  describe('overwrite', () => {
    it('replaces the digit at the caret and moves past it', async () => {
      await render(<Code rootProps={{ defaultValue: '1234' }} />)
      expect(input().value).toBe('123 4')
      await focus(input())
      await select(input(), 0)

      await typeKeys(input(), '9')

      expect(hidden().value).toBe('9234')
      expect(input().value).toBe('923 4')
      expect(selection(input())).toEqual([1, 1])
    })

    it('replaces the digit after the space with the caret before the space', async () => {
      await render(<Code rootProps={{ defaultValue: '1234' }} />)
      await focus(input())
      await select(input(), 3)

      await typeKeys(input(), '9')

      expect(hidden().value).toBe('1239')
      expect(input().value).toBe('123 9')
      expect(selection(input())).toEqual([5, 5])
    })

    it('appends at the end', async () => {
      await render(<Code rootProps={{ defaultValue: '123' }} />)
      await focus(input())
      await caretAtEnd(input())

      await typeKeys(input(), '4')

      expect(hidden().value).toBe('1234')
      expect(input().value).toBe('123 4')
    })

    it('deletes and shifts with Backspace, leaving no hole', async () => {
      await render(<Code rootProps={{ defaultValue: '123456' }} />)
      await focus(input())
      await select(input(), 2)

      await pressDelete(input(), 'Backspace')

      expect(hidden().value).toBe('13456')
      expect(input().value).toBe('134 56')
    })

    it('replaces into a full value instead of rejecting', async () => {
      const onValueInvalid = vi.fn()
      await render(<Code rootProps={{ defaultValue: '123456', onValueInvalid }} />)
      await focus(input())
      await select(input(), 1)

      await typeKeys(input(), '9')

      expect(hidden().value).toBe('193456')
      expect(input().value).toBe('193 456')
      expect(selection(input())).toEqual([2, 2])
      expect(onValueInvalid).not.toHaveBeenCalled()
    })
  })

  describe('paste and drop', () => {
    it('gives 5551234567 for a pasted (555) 123-4567, reason input-paste, with no onValueInvalid', async () => {
      const onValueChange = vi.fn()
      const onValueInvalid = vi.fn()
      await render(<Phone rootProps={{ onValueChange, onValueInvalid }} />)
      await focus(input())

      await paste(input(), PHONE_TEXT)

      expect(values(onValueChange)).toEqual([PHONE_FULL])
      expect(reasons(onValueChange)).toEqual(['input-paste'])
      expect(input().value).toBe(PHONE_TEXT)
      expect(onValueInvalid).not.toHaveBeenCalled()
    })

    it('gives 5551234567 for a pasted 555.123.4567 and reports it with reason input-paste', async () => {
      const onValueInvalid = vi.fn()
      await render(<Phone rootProps={{ onValueInvalid }} />)
      await focus(input())

      await paste(input(), '555.123.4567')

      expect(hidden().value).toBe(PHONE_FULL)
      expect(onValueInvalid).toHaveBeenCalledTimes(1)
      expect(details(onValueInvalid).reason).toBe('input-paste')
    })

    it('splices a paste at a caret in the middle', async () => {
      await render(<Phone rootProps={{ defaultValue: '5551234' }} />)
      await focus(input())
      await select(input(), 6)

      await paste(input(), '99')

      expect(hidden().value).toBe('555991234')
      expect(input().value).toBe('(555) 991-234')
    })

    it('replaces a selection with the pasted digits', async () => {
      await render(<Phone rootProps={{ defaultValue: PHONE_FULL }} />)
      await focus(input())
      await select(input(), 6, 9)

      await paste(input(), '999')

      expect(hidden().value).toBe('5559994567')
      expect(input().value).toBe('(555) 999-4567')
    })

    it('calls onValueComplete with input-paste for a complete value pasted over a selected complete value', async () => {
      const onValueComplete = vi.fn()
      await render(<Phone rootProps={{ defaultValue: PHONE_FULL, onValueComplete }} />)
      await focus(input())
      await select(input(), 0, PHONE_TEXT.length)

      await paste(input(), '5559876543')

      expect(values(onValueComplete)).toEqual(['5559876543'])
      expect(details(onValueComplete).reason).toBe('input-paste')
    })

    it('rejects the excess of a text longer than the slots', async () => {
      const onValueInvalid = vi.fn()
      await render(<Phone rootProps={{ onValueInvalid }} />)
      await focus(input())

      await paste(input(), '555123456789')

      expect(hidden().value).toBe(PHONE_FULL)
      expect(onValueInvalid).toHaveBeenCalledTimes(1)
    })

    it('inserts a drop of 123 at the drop position with reason input-change', async () => {
      const onValueChange = vi.fn()
      await render(<Phone rootProps={{ defaultValue: '5554567', onValueChange }} />)
      expect(input().value).toBe('(555) 456-7')
      await select(input(), 6)

      await edit(input(), 'insertFromDrop', { data: null, dataTransfer: transferOf('123') })

      expect(values(onValueChange)).toEqual([PHONE_FULL])
      expect(reasons(onValueChange)).toEqual(['input-change'])
      expect(input().value).toBe(PHONE_TEXT)
    })

    it('reads the data from dataTransfer when data is null', async () => {
      await render(<Phone />)
      await focus(input())

      await paste(input(), PHONE_TEXT, { via: 'transfer' })

      expect(hidden().value).toBe(PHONE_FULL)
      expect(input().value).toBe(PHONE_TEXT)
    })
  })

  describe('autofill', () => {
    it('conforms +1 617 253 5702 set in Tel by an input with no beforeinput and no inputType, the caret at the end', async () => {
      const onValueChange = vi.fn()
      await render(<Tel rootProps={{ onValueChange }} />)

      await inputOnly(input(), '+1 617 253 5702')

      expect(values(onValueChange)).toEqual(['6172535702'])
      expect(reasons(onValueChange)).toEqual(['input-change'])
      expect(input().value).toBe('+1 (617) 253-5702')
      expect(selection(input())).toEqual([17, 17])
    })

    it('conforms 617 253 5702 set in Phone', async () => {
      await render(<Phone />)

      await inputOnly(input(), '617 253 5702')

      expect(hidden().value).toBe('6172535702')
      expect(input().value).toBe('(617) 253-5702')
    })

    it('conforms the whole text of an insertReplacementText input with no beforeinput', async () => {
      await render(<Phone />)

      await inputOnly(input(), '6172535702', 'insertReplacementText', { data: '6172535702' })

      expect(hidden().value).toBe('6172535702')
      expect(input().value).toBe('(617) 253-5702')
    })

    it('replaces a selection with a cancelable insertReplacementText beforeinput', async () => {
      await render(<Phone rootProps={{ defaultValue: '5551234' }} />)
      await focus(input())
      await select(input(), 6, 9)

      const prevented = await edit(input(), 'insertReplacementText', { data: '999' })

      expect(prevented).toBe(true)
      expect(hidden().value).toBe('5559994')
      expect(input().value).toBe('(555) 999-4')
    })

    it('takes +1 617 253 5702 as 6172535702 with a normalizeValue stripping +1, and reports it without one', async () => {
      const onValueInvalid = vi.fn()
      await render(
        <Phone rootProps={{ normalizeValue: (text: string) => text.replace(/^\+1\s*/, '') }} />,
      )
      await render(<Phone suffix="-plain" rootProps={{ onValueInvalid }} />)

      await inputOnly(input(), '+1 617 253 5702')
      await inputOnly(input('-plain'), '+1 617 253 5702')

      expect(hidden().value).toBe('6172535702')
      expect(onValueInvalid).toHaveBeenCalledTimes(1)
      expect(onValueInvalid.mock.calls[0][0]).toBe('+1 617 253 5702')
    })

    it('puts the conformed value in the hidden input and FormData after each autofill', async () => {
      await render(<InForm />)

      await inputOnly(input(), '617 253 5702')
      expect(hidden().value).toBe('6172535702')
      expect(entries(form())).toEqual([['phone', '6172535702']])

      await inputOnly(input(), '(212) 555-0100', 'insertReplacementText', {
        data: '(212) 555-0100',
      })
      expect(hidden().value).toBe('2125550100')
      expect(entries(form())).toEqual([['phone', '2125550100']])
    })
  })

  describe('composition', () => {
    it('calls no onValueChange and keeps data-filled during a composition while the Input shows the composing text', async () => {
      const onValueChange = vi.fn()
      await render(<Phone rootProps={{ onValueChange }} />)
      await focus(input())
      expect(root()).not.toHaveAttribute('data-filled')
      const session = composition(input())

      await session.start()
      await session.update('5')

      expect(input().value).toBe('5')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(root()).not.toHaveAttribute('data-filled')
    })

    it('gives (555 for a compositionend with data ５５５', async () => {
      await render(<Phone />)
      await focus(input())
      const session = composition(input())

      await session.start()
      await session.update('５５５')
      await session.end('５５５')

      expect(hidden().value).toBe('555')
      expect(input().value).toBe('(555')
    })

    it('inserts one digit when input.value accumulates 555 while data is 5', async () => {
      const onValueChange = vi.fn()
      await render(<Phone rootProps={{ onValueChange }} />)
      await focus(input())
      const session = composition(input())

      await session.start()
      await session.update('5')
      await inputOnly(input(), '555', 'insertCompositionText', { data: '5', isComposing: true })
      await session.end('5')

      expect(values(onValueChange)).toEqual(['5'])
      expect(input().value).toBe('(5')
    })

    it('rejects letters composed into Phone at compositionend with onValueInvalid', async () => {
      const onValueChange = vi.fn()
      const onValueInvalid = vi.fn()
      await render(<Phone rootProps={{ onValueChange, onValueInvalid }} />)
      await focus(input())
      const session = composition(input())

      await session.start()
      await session.update('ab')
      expect(onValueInvalid).not.toHaveBeenCalled()
      await session.end('ab')

      expect(input().value).toBe('')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onValueInvalid).toHaveBeenCalledTimes(1)
      expect(onValueInvalid.mock.calls[0][0]).toBe('ab')
    })

    it('inserts at the caret saved at compositionstart in the middle of the value', async () => {
      await render(<Phone rootProps={{ defaultValue: '5551234' }} />)
      await focus(input())
      await select(input(), 6)
      const session = composition(input())

      await session.start()
      await session.update('9')
      await session.end('9')

      expect(hidden().value).toBe('55591234')
      expect(input().value).toBe('(555) 912-34')
    })

    it('does not prevent the insertCompositionText beforeinput', async () => {
      await render(<Phone />)
      await focus(input())
      const session = composition(input())
      await session.start()

      const prevented = await session.update('5', { cancelable: true })

      expect(prevented).toBe(false)
    })

    it('writes back the text and selection saved at compositionstart for an empty compositionend', async () => {
      const onValueChange = vi.fn()
      await render(<Phone rootProps={{ defaultValue: '555', onValueChange }} />)
      await focus(input())
      await caretAtEnd(input())
      const session = composition(input())

      await session.start()
      await session.update('x')
      expect(input().value).toBe('(555x')
      await session.end('')

      expect(input().value).toBe('(555')
      expect(selection(input())).toEqual([4, 4])
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('an Input replaced during a composition', () => {
    function Replaced(props: { field: string; onValueChange: (value: string) => void }) {
      return (
        <MaskedInput.Root mask="(999) 999-9999" onValueChange={props.onValueChange}>
          <MaskedInput.Input key={props.field} data-testid="input" aria-label="Phone" />
        </MaskedInput.Root>
      )
    }

    it('takes what is typed in the new Input', async () => {
      const onValueChange = vi.fn()
      const { setProps } = await render(<Replaced field="one" onValueChange={onValueChange} />)
      const replaced = input()
      await focus(replaced)
      await composition(replaced).start()
      await setProps({ field: 'two' })
      expect(input()).not.toBe(replaced)

      await focus(input())
      await typeKeys(input(), '5')
      expect(values(onValueChange)).toEqual(['5'])
      expect(input().value).toBe('(5')
    })
  })

  describe('android', () => {
    it('sets no composition flag: each input conforms at once', async () => {
      platformState.android = true
      const onValueChange = vi.fn()
      await render(<Phone rootProps={{ onValueChange }} />)
      await focus(input())
      const session = composition(input())

      await session.start()
      await session.update('5')

      expect(values(onValueChange)).toEqual(['5'])
      expect(input().value).toBe('(5')
    })

    it('writes the controller’s text back when the keyboard deletes again after a prevented deleteContentBackward', async () => {
      platformState.android = true
      const onValueChange = vi.fn()
      await render(<Phone rootProps={{ defaultValue: '5551', onValueChange }} />)
      await focus(input())
      await caretAtEnd(input())

      expect(await beforeInput(input(), 'deleteContentBackward')).toBe(true)
      expect(input().value).toBe('(555')
      await inputOnly(input(), '(55', 'deleteContentBackward')

      expect(input().value).toBe('(555')
      expect(selection(input())).toEqual([4, 4])
      expect(values(onValueChange)).toEqual(['555'])
    })

    it('conforms to the keyboard’s text when it applies a prevented insertText anyway, with no duplicate and one onValueChange', async () => {
      platformState.android = true
      const onValueChange = vi.fn()
      await render(<Phone rootProps={{ defaultValue: '555', onValueChange }} />)
      await focus(input())
      await caretAtEnd(input())

      expect(await beforeInput(input(), 'insertText', { data: '1' })).toBe(true)
      expect(input().value).toBe('(555) 1')
      await inputOnly(input(), '(5551', 'insertText', { data: '1' })

      expect(input().value).toBe('(555) 1')
      expect(hidden().value).toBe('5551')
      expect(values(onValueChange)).toEqual(['5551'])
    })

    it('does nothing more for an input whose text equals what the controller wrote', async () => {
      platformState.android = true
      const onValueChange = vi.fn()
      await render(<Phone rootProps={{ onValueChange }} />)
      await focus(input())

      expect(await beforeInput(input(), 'insertText', { data: '5' })).toBe(true)
      await inputOnly(input(), input().value, 'insertText', { data: '5' })

      expect(input().value).toBe('(5')
      expect(values(onValueChange)).toEqual(['5'])
    })

    it('changes nothing for a keydown with key Unidentified and keyCode 229 by itself', async () => {
      platformState.android = true
      const onValueChange = vi.fn()
      await render(<Phone rootProps={{ defaultValue: '555', onValueChange }} />)
      await focus(input())

      await keyDown(input(), { key: 'Unidentified', keyCode: 229 })

      expect(input().value).toBe('(555')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('drops a letter of an insertCompositionText in Phone at that input', async () => {
      platformState.android = true
      const onValueChange = vi.fn()
      await render(<Phone rootProps={{ defaultValue: '555', onValueChange }} />)
      await focus(input())
      await caretAtEnd(input())
      const session = composition(input())

      await session.start()
      await session.update('a')

      expect(input().value).toBe('(555')
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('undo and redo', () => {
    it('restores the value and the caret with Ctrl+Z, Ctrl+Shift+Z and Ctrl+Y', async () => {
      await render(<Phone />)
      await focus(input())
      await typeKeys(input(), '555')
      await select(input(), 2)
      await typeKeys(input(), '9')
      expect(hidden().value).toBe('5955')
      expect(input().value).toBe('(595) 5')
      expect(selection(input())).toEqual([3, 3])

      expect(await keyDown(input(), undoKeys(false))).toBe(true)
      expect(hidden().value).toBe('555')
      expect(input().value).toBe('(555')
      expect(selection(input())).toEqual([2, 2])

      expect(await keyDown(input(), redoKeys(false))).toBe(true)
      expect(hidden().value).toBe('5955')
      expect(input().value).toBe('(595) 5')
      expect(selection(input())).toEqual([3, 3])

      await keyDown(input(), undoKeys(false))
      expect(hidden().value).toBe('555')
      expect(await keyDown(input(), { key: 'y', code: 'KeyY', ctrlKey: true })).toBe(true)
      expect(hidden().value).toBe('5955')
      expect(selection(input())).toEqual([3, 3])
    })

    it('undoes and redoes on historyUndo and historyRedo beforeinput and prevents them', async () => {
      await render(<Phone />)
      await focus(input())
      await typeKeys(input(), '555')
      await select(input(), 2)
      await typeKeys(input(), '9')

      expect(await beforeInput(input(), 'historyUndo')).toBe(true)
      expect(input().value).toBe('(555')
      expect(selection(input())).toEqual([2, 2])

      expect(await beforeInput(input(), 'historyRedo')).toBe(true)
      expect(input().value).toBe('(595) 5')
      expect(selection(input())).toEqual([3, 3])
    })

    it('undoes for code KeyZ with key я', async () => {
      await render(<Phone />)
      await focus(input())
      await typeKeys(input(), '55')

      expect(await keyDown(input(), { key: 'я', code: 'KeyZ', ctrlKey: true })).toBe(true)

      expect(input().value).toBe('(5')
    })

    it('undoes with Meta+Z and not Ctrl+Z on Apple platforms, and the reverse elsewhere', async () => {
      platformState.apple = true
      await render(<Phone />)
      await focus(input())
      await typeKeys(input(), '55')

      expect(await keyDown(input(), undoKeys(false))).toBe(false)
      expect(input().value).toBe('(55')
      expect(await keyDown(input(), undoKeys(true))).toBe(true)
      expect(input().value).toBe('(5')

      platformState.apple = false
      expect(await keyDown(input(), undoKeys(true))).toBe(false)
      expect(input().value).toBe('(5')
      expect(await keyDown(input(), undoKeys(false))).toBe(true)
      expect(input().value).toBe('')
    })

    it('keeps 100 entries over 101 edits, the first one gone', async () => {
      const onValueChange = vi.fn()
      await render(<Phone rootProps={{ onValueChange }} />)
      await editPastUndoLimit()
      expect(onValueChange).toHaveBeenCalledTimes(101)
      expect(hidden().value).toBe('5')

      for (let index = 0; index < 99; index += 1) {
        await keyDown(input(), undoKeys(false))
      }
      expect(hidden().value).toBe('')
      await keyDown(input(), undoKeys(false))
      expect(hidden().value).toBe('5')
      expect(onValueChange).toHaveBeenCalledTimes(201)

      expect(await keyDown(input(), undoKeys(false))).toBe(true)

      expect(hidden().value).toBe('5')
      expect(onValueChange).toHaveBeenCalledTimes(201)
    })

    it('prevents an undo with nothing to undo and changes nothing', async () => {
      const onValueChange = vi.fn()
      await render(<Phone rootProps={{ defaultValue: '555', onValueChange }} />)
      await focus(input())

      expect(await keyDown(input(), undoKeys(false))).toBe(true)

      expect(input().value).toBe('(555')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('undoes and redoes the same edit again after the app ignored it', async () => {
      const { setProps } = await render(<PhoneControlled />)
      await focus(input())
      await typeKeys(input(), '555')

      await setProps({ frozen: true })
      await keyDown(input(), undoKeys(false))
      expect(input().value).toBe('(555')
      await setProps({ frozen: false })
      await keyDown(input(), undoKeys(false))
      expect(input().value).toBe('(55')

      await setProps({ frozen: true })
      await keyDown(input(), redoKeys(false))
      expect(input().value).toBe('(55')
      await setProps({ frozen: false })
      await keyDown(input(), redoKeys(false))
      expect(input().value).toBe('(555')
    })

    it.each([
      { name: 'undoes', inputType: 'historyUndo', init: {} },
      { name: 'edits', inputType: 'insertText', init: { data: '5' } },
    ])(
      'undoes the last edit after the app ignored two $name at once',
      async ({ inputType, init }) => {
        const onValueChange = vi.fn()
        const { setProps } = await render(<PhoneControlled onValueChange={onValueChange} />)
        await focus(input())
        await typeKeys(input(), '123')

        await setProps({ frozen: true, onValueChange })
        await act(async () => {
          dispatchBeforeInput(input(), inputType, init)
          dispatchBeforeInput(input(), inputType, init)
        })
        expect(onValueChange).toHaveBeenCalledTimes(5)
        expect(input().value).toBe('(123')

        await setProps({ frozen: false })
        await keyDown(input(), undoKeys(false))
        expect(input().value).toBe('(12')
      },
    )

    it('reports undo with reason input-change; a cancel keeps the value and the history position', async () => {
      let refuse = false
      const onValueChange = vi.fn((_value: string, eventDetails: any) => {
        if (refuse) {
          eventDetails.cancel()
        }
      })
      await render(<Phone rootProps={{ onValueChange }} />)
      await focus(input())
      await typeKeys(input(), '555')
      refuse = true

      await keyDown(input(), undoKeys(false))
      expect(values(onValueChange).at(-1)).toBe('55')
      expect(details(onValueChange).reason).toBe('input-change')
      expect(input().value).toBe('(555')
      expect(hidden().value).toBe('555')

      refuse = false
      await keyDown(input(), undoKeys(false))
      expect(input().value).toBe('(55')
    })

    it.each([
      {
        name: 'a controlled value from outside',
        fixture: () => <PhoneControlled form="native" />,
        before: '(5',
        async run() {
          await clickWithoutFocus(byTestId('set-value'))
          expect(input().value).toBe(PHONE_TEXT)
          await keyDown(input(), undoKeys(false))
        },
        after: PHONE_TEXT,
      },
      {
        name: 'a form reset',
        fixture: () => <InForm />,
        before: '(5',
        async run() {
          await resetForm(form())
          expect(input().value).toBe('')
          await keyDown(input(), undoKeys(false))
        },
        after: '',
      },
      {
        name: 'a new edit after an undo',
        fixture: () => <InForm />,
        before: '(5',
        async run() {
          await keyDown(input(), undoKeys(false))
          expect(input().value).toBe('')
          await typeKeys(input(), '9')
          await keyDown(input(), redoKeys(false))
        },
        after: '(9',
      },
    ])('clears the history after $name', async ({ fixture, before, run, after }) => {
      await render(fixture())
      await focus(input())
      await typeKeys(input(), '5')
      expect(input().value).toBe(before)

      await run()

      expect(input().value).toBe(after)
    })
  })

  describe('function mask', () => {
    it('formats a Visa number 4-4-4-4 and an American Express number 4-6-5', async () => {
      await render(<Card />)
      await render(<Card suffix="-amex" />)
      await focus(input())
      await typeKeys(input(), VISA)
      await focus(input('-amex'))
      await typeKeys(input('-amex'), AMEX)

      expect(input().value).toBe('4111 1111 1111 1111')
      expect(input('-amex').value).toBe(AMEX_TEXT)
    })

    it('makes 15 digits complete for American Express and not for Visa', async () => {
      await render(<Card />)
      await render(<Card suffix="-amex" />)
      await focus(input())
      await typeKeys(input(), VISA.slice(0, 15))
      await focus(input('-amex'))
      await typeKeys(input('-amex'), AMEX)

      expect(root()).not.toHaveAttribute('data-complete')
      expect(root('-amex')).toHaveAttribute('data-complete')
    })

    it('writes the hidden pattern of the mask for the current value', async () => {
      await render(<Card />)
      expect(hidden()).toHaveAttribute('pattern', '(?:\\d){16}')
      await focus(input())

      await typeKeys(input(), '37')

      expect(hidden()).toHaveAttribute('pattern', '(?:\\d){15}')
    })

    it('formats again when 3 then 7 changes the mask, keeping the caret after the 7', async () => {
      await render(<Card rootProps={{ defaultValue: '111111111' }} />)
      expect(input().value).toBe('1111 1111 1')
      await focus(input())
      await select(input(), 0)

      await typeKeys(input(), '3')
      expect(input().value).toBe('3111 1111 11')
      await typeKeys(input(), '7')

      expect(input().value).toBe('3711 111111 1')
      expect(selection(input())).toEqual([2, 2])
    })

    it('settles a mask that changes on every call in two passes', async () => {
      const mask = vi.fn(createUnstableMask())
      const onValueChange = vi.fn()
      await render(<Unstable mask={mask} rootProps={{ onValueChange }} />)
      await focus(input())
      const before = mask.mock.calls.length

      await expect(async () => {
        await typeKeys(input(), '12')
      }).toWarnDev(UNSETTLED_MASK)

      expect(values(onValueChange)).toEqual(['1', '12'])
      expect(hidden().value).toBe('12')
      expect(['12', '1-2']).toContain(input().value)
      expect(mask.mock.calls.length - before).toBeLessThan(50)
    })

    it('calls the function with the raw value, never the text', async () => {
      const mask = vi.fn(cardMask)
      await render(<Card rootProps={{ mask }} />)
      await focus(input())

      await typeKeys(input(), '41111')

      const seen = mask.mock.calls.map((call) => call[0])
      expect(seen).toContain('41111')
      expect(seen.filter((value) => !/^\d*$/.test(value))).toEqual([])
    })
  })

  describe('tokens and syntax', () => {
    it('makes the 9 after a backslash a literal', async () => {
      await render(<Phone rootProps={{ mask: '\\9 999' }} />)
      await focus(input())

      await typeKeys(input(), '123')

      expect(input().value).toBe('9 123')
      expect(hidden().value).toBe('123')
    })

    it('formats the array mask as +44 1234 567890 and conforms a pasted +441234567890', async () => {
      const onValueInvalid = vi.fn()
      await render(<ArrayMask rootProps={{ onValueInvalid }} />)
      await focus(input())

      await paste(input(), '+441234567890')

      expect(hidden().value).toBe('1234567890')
      expect(input().value).toBe('+44 1234 567890')
      expect(onValueInvalid).not.toHaveBeenCalled()
    })

    it('takes digits in ### with a # token', async () => {
      await render(<Phone rootProps={{ mask: '###', tokens: { '#': { pattern: /\d/ } } }} />)
      await focus(input())

      await typeKeys(input(), '12a3')

      expect(input().value).toBe('123')
      expect(hidden().value).toBe('123')
    })

    it('makes a a literal when its token is removed', async () => {
      await render(<Phone rootProps={{ mask: 'a-999', tokens: { a: undefined } }} />)
      await focus(input())

      await typeKeys(input(), '1')

      expect(input().value).toBe('a-1')
      expect(hidden().value).toBe('1')
    })

    it('runs Plate’s transform before its pattern', async () => {
      const onValueInvalid = vi.fn()
      await render(<Plate rootProps={{ onValueInvalid }} />)
      await focus(input())

      await typeKeys(input(), 'a')

      expect(hidden().value).toBe('A')
      expect(input().value).toBe('A')
      expect(onValueInvalid).not.toHaveBeenCalled()
    })

    it('fills one slot with a letter outside the BMP and puts the caret after both code units', async () => {
      await render(<Phone rootProps={{ mask: 'aa' }} />)
      await focus(input())

      await typeKeys(input(), '𝒜')
      expect(hidden().value).toBe('𝒜')
      expect(selection(input())).toEqual([2, 2])
      await typeKeys(input(), 'b')

      expect(hidden().value).toBe('𝒜b')
    })
  })

  describe('controlled and events', () => {
    it('calls onValueChange once per edit with formattedValue and complete', async () => {
      const onValueChange = vi.fn()
      await render(<Phone rootProps={{ defaultValue: '555123456', onValueChange }} />)
      await focus(input())
      await caretAtEnd(input())

      await typeKeys(input(), '7')
      await pressDelete(input(), 'Backspace')

      expect(values(onValueChange)).toEqual([PHONE_FULL, '555123456'])
      expect(
        onValueChange.mock.calls.map((call) => [call[1].formattedValue, call[1].complete]),
      ).toEqual([
        [PHONE_TEXT, true],
        ['(555) 123-456', false],
      ])
    })

    it('leaves the text, the caret and the hidden input as they were on cancel()', async () => {
      const onValueChange = vi.fn((_value: string, eventDetails: any) => eventDetails.cancel())
      await render(<Phone rootProps={{ defaultValue: '555', onValueChange }} />)
      await focus(input())
      await caretAtEnd(input())

      const prevented = await typeKeys(input(), '1')

      expect(prevented).toEqual([true])
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(input().value).toBe('(555')
      expect(selection(input())).toEqual([4, 4])
      expect(hidden().value).toBe('555')
    })

    it('keeps the text and the caret when the controlled setter is never called', async () => {
      const onValueChange = vi.fn()
      await render(<PhoneControlled initial="555" frozen onValueChange={onValueChange} />)
      await focus(input())
      await select(input(), 2)

      await typeKeys(input(), '9')
      await settle()

      expect(values(onValueChange)).toEqual(['5955'])
      expect(input().value).toBe('(555')
      expect(selection(input())).toEqual([2, 2])
    })

    it('formats and writes an outside value with no onValueChange and the caret at the end of the focused Input', async () => {
      const onValueChange = vi.fn()
      await render(<PhoneControlled onValueChange={onValueChange} />)
      await focus(input())
      await select(input(), 0)

      await clickWithoutFocus(byTestId('set-value'))
      await settle()

      expect(input()).toHaveFocus()
      expect(input().value).toBe(PHONE_TEXT)
      expect(selection(input())).toEqual([14, 14])
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('reports an outside 5551234567x once with reason none as 5551234567', async () => {
      const onValueChange = vi.fn()
      await render(<PhoneControlled next="5551234567x" onValueChange={onValueChange} />)

      await clickWithoutFocus(byTestId('set-value'))
      await settle()

      expect(values(onValueChange)).toEqual([PHONE_FULL])
      expect(reasons(onValueChange)).toEqual(['none'])
      expect(input().value).toBe(PHONE_TEXT)
    })

    it('does not report the same outside value again over three renders', async () => {
      const onValueChange = vi.fn()
      await render(<PhoneControlled next="5551234567x" frozen onValueChange={onValueChange} />)
      await clickWithoutFocus(byTestId('set-value'))
      await settle()
      expect(onValueChange).toHaveBeenCalledTimes(1)

      for (let index = 0; index < 3; index += 1) {
        await clickWithoutFocus(byTestId('rerender'))
        await settle()
      }

      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('dispatches no synthetic input or change event on the Input', async () => {
      await render(<PhoneControlled />)
      const seen: string[] = []
      const record = (event: Event) => seen.push(event.type)
      input().addEventListener('input', record)
      input().addEventListener('change', record)
      await focus(input())

      await typeKeys(input(), '555')
      await pressDelete(input(), 'Backspace')
      await paste(input(), '1')
      await keyDown(input(), undoKeys(false))
      await clickWithoutFocus(byTestId('set-value'))
      await settle()

      expect(input().value).toBe(PHONE_TEXT)
      expect(seen).toEqual([])
    })

    it('calls onValueComplete once, after onValueChange, when the last slot fills, and not for a later edit that keeps it complete', async () => {
      const log: string[] = []
      const onValueChange = vi.fn(() => log.push('change'))
      const onValueComplete = vi.fn(() => log.push('complete'))
      await render(<Phone rootProps={{ onValueChange, onValueComplete }} />)
      await focus(input())

      await typeKeys(input(), PHONE_FULL)
      expect(values(onValueComplete)).toEqual([PHONE_FULL])
      expect(details(onValueComplete).reason).toBe('input-change')
      expect(log.slice(-2)).toEqual(['change', 'complete'])
      await select(input(), 1, 2)
      await typeKeys(input(), '9')

      expect(hidden().value).toBe('9551234567')
      expect(onValueComplete).toHaveBeenCalledTimes(1)
    })

    it('does not call onValueComplete for a controlled value or a reset', async () => {
      const onValueComplete = vi.fn()
      const onResetComplete = vi.fn()
      await render(<PhoneControlled rootProps={{ onValueComplete }} />)
      await render(
        <InForm
          suffix="-form"
          rootProps={{ defaultValue: PHONE_FULL, onValueComplete: onResetComplete }}
        />,
      )
      await clickWithoutFocus(byTestId('set-value'))
      await settle()
      expect(input().value).toBe(PHONE_TEXT)
      await focus(input('-form'))
      await caretAtEnd(input('-form'))
      await pressDelete(input('-form'), 'Backspace')
      expect(hidden('-form').value).toBe('555123456')

      await resetForm(form('-form'))

      expect(hidden('-form').value).toBe(PHONE_FULL)
      expect(onValueComplete).not.toHaveBeenCalled()
      expect(onResetComplete).not.toHaveBeenCalled()
    })

    it('does not call onValueInvalid for the literals of a pasted text or for a deletion', async () => {
      const onValueInvalid = vi.fn()
      await render(<Phone rootProps={{ onValueInvalid }} />)
      await focus(input())

      await paste(input(), PHONE_TEXT)
      expect(hidden().value).toBe(PHONE_FULL)
      await pressDelete(input(), 'Backspace')
      expect(hidden().value).toBe('555123456')

      expect(onValueInvalid).not.toHaveBeenCalled()
    })
  })

  describe('formatOnBlur', () => {
    it('shows the raw value on focus with the caret after (555) 1 mapped to after 5551', async () => {
      await render(<BlurFormat rootProps={{ defaultValue: PHONE_FULL }} />)
      expect(input().value).toBe(PHONE_TEXT)
      await select(input(), 7)

      await focus(input())

      expect(input().value).toBe(PHONE_FULL)
      expect(selection(input())).toEqual([4, 4])
    })

    it('formats again on blur, and neither calls onValueChange', async () => {
      const onValueChange = vi.fn()
      await render(<BlurFormat rootProps={{ defaultValue: PHONE_FULL, onValueChange }} />)
      await focus(input())
      expect(input().value).toBe(PHONE_FULL)

      await blur(input())

      expect(input().value).toBe(PHONE_TEXT)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('edits the raw text while focused and reports the formatted value', async () => {
      const onValueChange = vi.fn()
      await render(<BlurFormat rootProps={{ onValueChange }} />)
      await focus(input())

      await typeKeys(input(), '5551')

      expect(input().value).toBe('5551')
      expect(details(onValueChange).formattedValue).toBe('(555) 1')
    })

    it('keeps the hidden input and FormData as without the prop', async () => {
      await render(<BlurFormat form="native" />)
      await focus(input())

      await typeKeys(input(), '5551')

      expect(input().value).toBe('5551')
      expect(hidden().value).toBe('5551')
      expect(entries(form())).toEqual([['phone', '5551']])
    })

    it('mirrors the raw text in the Guide while focused', async () => {
      await render(<BlurFormat />)
      await focus(input())

      await typeKeys(input(), '555')
      expect(typedPart().textContent).toBe('555')
      expect(remainingPart().textContent).toBe('_______')
      await blur(input())

      expect(typedPart().textContent).toBe('(555')
      expect(remainingPart().textContent).toBe(') ___-____')
    })
  })

  describe('forms', () => {
    it('submits phone=5551234567 from InForm', async () => {
      let submitted: Array<[string, FormDataEntryValue]> = []
      const onSubmit = vi.fn((event: any) => {
        event.preventDefault()
        submitted = Array.from(new FormData(event.currentTarget).entries())
      })
      const { user } = await render(<InForm formProps={{ onSubmit }} />)
      await focus(input())
      await typeKeys(input(), PHONE_FULL)

      await user.click(byTestId('submit'))

      expect(onSubmit).toHaveBeenCalledTimes(1)
      expect(submitted).toEqual([['phone', PHONE_FULL]])
    })

    it('submits phone=(555) 123-4567 from Formatted', async () => {
      await render(<Formatted />)
      await focus(input())

      await typeKeys(input(), PHONE_FULL)

      expect(entries(form())).toEqual([['phone', PHONE_TEXT]])
    })

    it('adds no entry for the Input: one phone in FormData', async () => {
      await render(<InForm rootProps={{ defaultValue: PHONE_FULL }} />)

      expect(entries(form())).toEqual([['phone', PHONE_FULL]])
    })

    it('submits under the Field’s name over the Root’s', async () => {
      await render(<InForm fieldProps={{ name: 'tel' }} rootProps={{ defaultValue: PHONE_FULL }} />)

      expect(entries(form())).toEqual([['tel', PHONE_FULL]])
    })

    it('submits nothing when Disabled', async () => {
      await render(<Disabled form="native" rootProps={{ defaultValue: PHONE_FULL }} />)

      expect(input()).toBeDisabled()
      expect(entries(form())).toEqual([])
    })

    it('submits with a form outside it named by form="f"', async () => {
      const outside = outsideForm('f')
      await render(<Phone rootProps={{ form: 'f', defaultValue: PHONE_FULL }} />)

      expect(entries(outside)).toEqual([['phone', PHONE_FULL]])
    })

    it('gives Base UI Form’s onFormSubmit 5551234567 under phone', async () => {
      const onFormSubmit = vi.fn()
      const { user } = await render(
        <MaskedFixture form="base" fieldProps={{ name: 'phone' }} formProps={{ onFormSubmit }} />,
      )
      await focus(input())
      await typeKeys(input(), PHONE_FULL)

      await user.click(byTestId('submit'))

      expect(onFormSubmit).toHaveBeenCalledTimes(1)
      expect(onFormSubmit.mock.calls[0][0]).toEqual({ phone: PHONE_FULL })
    })
  })

  describe('form reset', () => {
    it('calls onValueChange(defaultValue, form-reset) once for form.reset() and for the reset button, and the Input and hidden input agree', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<InForm rootProps={{ defaultValue: '555', onValueChange }} />)
      const resets = () => reasons(onValueChange).filter((reason) => reason === 'form-reset')
      await focus(input())
      await caretAtEnd(input())
      await typeKeys(input(), '1')

      await resetForm(form())
      expect(resets()).toHaveLength(1)
      expect(values(onValueChange).at(-1)).toBe('555')
      expect(input().value).toBe('(555')
      expect(hidden().value).toBe('555')

      await focus(input())
      await caretAtEnd(input())
      await typeKeys(input(), '2')
      expect(input().value).toBe('(555) 2')
      await user.click(byTestId('reset'))
      await afterTasks()

      expect(resets()).toHaveLength(2)
      expect(values(onValueChange).at(-1)).toBe('555')
      expect(input().value).toBe('(555')
      expect(hidden().value).toBe('555')
    })

    it('keeps the value when a reset listener calls preventDefault()', async () => {
      const onValueChange = vi.fn()
      await render(<InForm rootProps={{ defaultValue: '555', onValueChange }} />)
      await focus(input())
      await caretAtEnd(input())
      await typeKeys(input(), '1')
      form().addEventListener('reset', (event) => event.preventDefault())

      await resetForm(form())

      expect(input().value).toBe('(555) 1')
      expect(hidden().value).toBe('5551')
      expect(reasons(onValueChange)).toEqual(['input-change'])
    })

    it.skipIf(isJSDOM)(
      'keeps the value and the undo history when an ancestor cancels the reset of a real press',
      async () => {
        const onValueChange = vi.fn()
        await render(<InForm rootProps={{ defaultValue: '555', onValueChange }} />)
        await focus(input())
        await caretAtEnd(input())
        await typeKeys(input(), '1')

        expect(await cancelledReset(() => realClick(byTestId('reset')))).toBe(1)

        expect(input().value).toBe('(555) 1')
        expect(entries(form())).toEqual([['phone', '5551']])
        expect(reasons(onValueChange)).toEqual(['input-change'])
        await focus(input())
        await keyDown(input(), undoKeys(false))
        expect(entries(form())).toEqual([['phone', '555']])
      },
    )

    it('calls nothing for a reset with the value already at defaultValue', async () => {
      const onValueChange = vi.fn()
      await render(<InForm rootProps={{ defaultValue: '555', onValueChange }} />)

      await resetForm(form())

      expect(input().value).toBe('(555')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('writes the Root’s value back into the Input when the form-reset change is canceled', async () => {
      const onValueChange = vi.fn((_value: string, eventDetails: any) => {
        if (eventDetails.reason === 'form-reset') {
          eventDetails.cancel()
        }
      })
      await render(<InForm rootProps={{ defaultValue: '555', onValueChange }} />)
      await focus(input())
      await caretAtEnd(input())
      await typeKeys(input(), '1')

      await resetForm(form())

      expect(reasons(onValueChange)).toEqual(['input-change', 'form-reset'])
      expect(input().value).toBe('(555) 1')
      expect(hidden().value).toBe('5551')
    })

    it('calls PhoneControlled’s onValueChange with defaultValue and shows what its state says', async () => {
      const onValueChange = vi.fn()
      await render(<PhoneControlled form="native" initial="555" onValueChange={onValueChange} />)
      await focus(input())
      await caretAtEnd(input())
      await typeKeys(input(), '1')
      expect(input().value).toBe('(555) 1')

      await resetForm(form())

      expect(values(onValueChange).at(-1)).toBe('')
      expect(reasons(onValueChange).at(-1)).toBe('form-reset')
      expect(input().value).toBe('')
      expect(hidden().value).toBe('')
    })
  })

  describe('field validation', () => {
    it('makes Required submitted empty valueMissing, with its Field.Error, data-invalid and aria-invalid', async () => {
      const onFormSubmit = vi.fn()
      const { user } = await render(<Required formProps={{ onFormSubmit }} />)
      expect(root()).not.toHaveAttribute('data-invalid')

      await user.click(byTestId('submit'))

      expect(onFormSubmit).not.toHaveBeenCalled()
      expect(hidden().validity.valueMissing).toBe(true)
      expect(byTestId('error-missing')).toHaveTextContent('Enter a phone number')
      expect(root()).toHaveAttribute('data-invalid')
      expect(input()).toHaveAttribute('data-invalid')
      expect(input()).toHaveAttribute('aria-invalid', 'true')
    })

    it('makes 555 submitted patternMismatch with its Field.Error', async () => {
      const { user } = await render(<Required />)
      await focus(input())
      await typeKeys(input(), '555')

      await user.click(byTestId('submit'))

      expect(hidden().validity.patternMismatch).toBe(true)
      expect(byTestId('error-pattern')).toHaveTextContent('Enter all 10 digits')
      expect(screen.queryByTestId('error-missing')).toBe(null)
    })

    it('makes a complete value valid with no error', async () => {
      const onFormSubmit = vi.fn()
      const { user } = await render(<Required formProps={{ onFormSubmit }} />)
      await focus(input())
      await typeKeys(input(), PHONE_FULL)

      await user.click(byTestId('submit'))

      expect(onFormSubmit).toHaveBeenCalledTimes(1)
      expect(root()).not.toHaveAttribute('data-invalid')
      expect(screen.queryByTestId('error-missing')).toBe(null)
      expect(screen.queryByTestId('error-pattern')).toBe(null)
    })

    it('sets no aria-invalid before submit by default, and under onBlur none until the blur', async () => {
      await render(<Required />)
      await render(<Required suffix="-blur" fieldProps={{ validationMode: 'onBlur' }} />)
      await focus(input())
      await typeKeys(input(), '5')
      await focus(byTestId('after'))
      expect(input()).not.toHaveAttribute('aria-invalid', 'true')
      await focus(input('-blur'))

      await typeKeys(input('-blur'), '5')
      expect(input('-blur')).not.toHaveAttribute('aria-invalid', 'true')
      await focus(byTestId('after-blur'))

      expect(input('-blur')).toHaveAttribute('aria-invalid', 'true')
    })

    it('revalidates on each edit under onChange', async () => {
      await render(<Required fieldProps={{ validationMode: 'onChange' }} />)
      await focus(input())

      await typeKeys(input(), '5')
      expect(input()).toHaveAttribute('aria-invalid', 'true')
      await typeKeys(input(), '551234567')

      expect(input()).not.toHaveAttribute('aria-invalid', 'true')
    })

    it('gives Field’s validate the form value, and Card’s Luhn check sets customError for a bad number', async () => {
      const validate = vi.fn(() => null)
      const validateFormatted = vi.fn(() => null)
      await render(<Phone fieldProps={{ validate, validationMode: 'onBlur' }} />)
      await render(
        <Formatted
          suffix="-formatted"
          fieldProps={{ validate: validateFormatted, validationMode: 'onBlur' }}
        />,
      )
      await render(<Card suffix="-card" fieldProps={{ validationMode: 'onBlur' }} />)

      await focus(input())
      await typeKeys(input(), PHONE_FULL)
      await focus(input('-formatted'))
      await typeKeys(input('-formatted'), PHONE_FULL)
      await focus(input('-card'))
      await typeKeys(input('-card'), '4111111111111112')
      await focus(byTestId('after-card'))

      expect(validate).toHaveBeenLastCalledWith(PHONE_FULL, expect.anything())
      expect(validateFormatted).toHaveBeenLastCalledWith(PHONE_TEXT, expect.anything())
      expect(hidden('-card').validity.customError).toBe(true)
      expect(field('-card')).toHaveAttribute('data-invalid')
      expect(byTestId('error-custom-card')).toHaveTextContent('Enter a valid card number')
    })

    it('focuses the Input through the hidden input on an invalid submit', async () => {
      const { user } = await render(<Required />)
      expect(input()).not.toHaveFocus()

      await user.click(byTestId('submit'))

      expect(input()).toHaveFocus()
    })

    it('sets data-touched after the blur and data-dirty after an edit; data-filled and data-focused follow', async () => {
      await render(<Phone />)
      for (const name of ['data-touched', 'data-dirty', 'data-filled', 'data-focused']) {
        expect(root()).not.toHaveAttribute(name)
      }

      await focus(input())
      expect(root()).toHaveAttribute('data-focused')
      expect(input()).toHaveAttribute('data-focused')
      await typeKeys(input(), '5')
      expect(root()).toHaveAttribute('data-dirty')
      expect(root()).toHaveAttribute('data-filled')
      expect(input()).toHaveAttribute('data-filled')
      await focus(byTestId('after'))

      expect(root()).toHaveAttribute('data-touched')
      expect(input()).toHaveAttribute('data-touched')
      expect(root()).not.toHaveAttribute('data-focused')
    })

    it('merges an app aria-describedby with the Description’s and the Error’s ids', async () => {
      const { user } = await render(
        <div>
          <p id="hint">Include the area code</p>
          <Required inputProps={{ 'aria-describedby': 'hint' }} />
        </div>,
      )

      await user.click(byTestId('submit'))

      const ids = input().getAttribute('aria-describedby')?.split(' ') ?? []
      expect(ids).toContain('hint')
      expect(ids).toContain(description().id)
      expect(ids).toContain(byTestId('error-missing').id)
    })
  })

  describe('guide', () => {
    it('sets data-complete, data-filled and data-focused on the Guide as on the Root', async () => {
      await render(<Phone rootProps={{ defaultValue: PHONE_FULL }} />)
      expect(guideStates(guide())).toEqual([true, true, false])

      await focus(input())
      expect(guideStates(guide())).toEqual(guideStates(root()))
      expect(guideStates(guide())).toEqual([true, true, true])
      await pressDelete(input(), 'Backspace')

      expect(guideStates(guide())).toEqual(guideStates(root()))
      expect(guideStates(guide())).toEqual([false, true, true])
    })

    it('lets render and plain children replace the two spans, render getting typed and remaining', async () => {
      await render(
        <Phone
          rootProps={{ defaultValue: '555' }}
          guideProps={{
            render: (props: any, state: any) => (
              <span {...props}>{`${state.typed}|${state.remaining}`}</span>
            ),
          }}
        />,
      )
      await render(<Phone suffix="-children" guideProps={{ children: 'Format' }} />)

      expect(guide().textContent).toBe('(555|) ___-____')
      expect(guide().querySelector('[data-typed]')).toBe(null)
      expect(guide('-children').textContent).toBe('Format')
      expect(guide('-children').querySelector('[data-typed]')).toBe(null)
    })

    it('leaves [data-remaining] empty for a complete value', async () => {
      await render(<Phone rootProps={{ defaultValue: PHONE_FULL }} />)

      expect(typedPart().textContent).toBe(PHONE_TEXT)
      expect(remainingPart().textContent).toBe('')
    })

    it.skipIf(isJSDOM)(
      'ends [data-typed] within 1 px of the end of the Input’s text in the styled layout',
      async () => {
        await render(<MaskedFixture styled rootProps={{ defaultValue: '555' }} />)

        const end = textStart(input()) + textWidth(input(), input().value)

        expect(Math.abs(typedPart().getBoundingClientRect().right - end)).toBeLessThanOrEqual(1)
      },
    )
  })

  describe('server and hydration', () => {
    it('renders the formatted value, inputmode, the hidden value and pattern and the Guide’s spans', async () => {
      const { container } = await renderToString(<Phone rootProps={{ defaultValue: PHONE_FULL }} />)
      const server = (testId: string) =>
        container.querySelector(`[data-testid="${testId}"]`) as HTMLElement
      const serverInput = server('input') as HTMLInputElement
      const serverHidden = server('root').lastElementChild as HTMLInputElement

      expect(serverInput.getAttribute('value')).toBe(PHONE_TEXT)
      expect(serverInput).toHaveAttribute('inputmode', 'numeric')
      expect(serverHidden.getAttribute('value')).toBe(PHONE_FULL)
      expect(serverHidden).toHaveAttribute('pattern', '(?:\\d){10}')
      expect(server('guide').querySelector('[data-typed]')?.textContent).toBe(PHONE_TEXT)
      expect(server('guide').querySelector('[data-remaining]')?.textContent).toBe('')
    })

    it('renders an empty Phone with no value, no data-filled and the whole template', async () => {
      const { container } = await renderToString(<Phone />)
      const server = (testId: string) =>
        container.querySelector(`[data-testid="${testId}"]`) as HTMLElement

      expect((server('input') as HTMLInputElement).value).toBe('')
      expect(server('root')).not.toHaveAttribute('data-filled')
      expect(server('guide').querySelector('[data-remaining]')?.textContent).toBe('(___) ___-____')
    })

    it('renders Card with 378282246310005 in the 4-6-5 format', async () => {
      const { container } = await renderToString(<Card rootProps={{ defaultValue: AMEX }} />)

      expect(
        (container.querySelector('[data-testid="input"]') as HTMLInputElement).getAttribute(
          'value',
        ),
      ).toBe(AMEX_TEXT)
    })

    it.each([
      { name: 'a filled Phone', element: () => <Phone rootProps={{ defaultValue: PHONE_FULL }} /> },
      { name: 'an empty Phone', element: () => <Phone /> },
      {
        name: 'an American Express Card',
        element: () => <Card rootProps={{ defaultValue: AMEX }} />,
      },
    ])('hydrates $name with no mismatch', async ({ element }) => {
      const { container, hydrate } = await renderToString(element())
      const text = (container.querySelector('[data-testid="input"]') as HTMLInputElement).value

      await expect(async () => {
        await expect(async () => {
          await hydrate()
        }).not.toErrorDev()
      }).not.toWarnDev()
      await settle()

      expect(input().value).toBe(text)
    })

    it('conforms a text set in the server-rendered Input before hydration and reports it once with input-change', async () => {
      const onValueChange = vi.fn()
      const { container, hydrate } = await renderToString(<Phone rootProps={{ onValueChange }} />)
      setNativeValue(
        container.querySelector('[data-testid="input"]') as HTMLInputElement,
        '617 253 5702',
      )

      await hydrate()
      await settle()

      expect(values(onValueChange)).toEqual(['6172535702'])
      expect(reasons(onValueChange)).toEqual(['input-change'])
      expect(input().value).toBe('(617) 253-5702')
    })
  })

  describe.skipIf(isJSDOM)('rtl', () => {
    it('gives the same value, text and caret offsets as left to right when typing', async () => {
      await render(<Rtl />)
      await focus(input())

      await typeKeys(input(), '5551')

      expect(hidden().value).toBe('5551')
      expect(input().value).toBe('(555) 1')
      expect(selection(input())).toEqual([7, 7])
    })

    it('deletes as left to right with Backspace after a literal', async () => {
      await render(<Rtl rootProps={{ defaultValue: '5551234' }} />)
      await focus(input())
      await select(input(), 6)

      await pressDelete(input(), 'Backspace')

      expect(hidden().value).toBe('551234')
      expect(input().value).toBe('(551) 234')
      expect(selection(input())).toEqual([3, 3])
    })

    it('starts the Guide’s template at the Input’s text start, inheriting the Root’s dir', async () => {
      await render(<Rtl rootProps={{ defaultValue: '555' }} />)

      expect(getComputedStyle(byTestId('page')).direction).toBe('rtl')
      expect(getComputedStyle(input()).direction).toBe('ltr')
      expect(getComputedStyle(guide()).direction).toBe('ltr')
      expect(
        Math.abs(typedPart().getBoundingClientRect().left - textStart(input())),
      ).toBeLessThanOrEqual(1)
    })
  })

  describe.skipIf(isJSDOM)('real keys', () => {
    it('gives (555) 123-4567 for real typing of 5551234567', async () => {
      const { userEvent: browserUser } = await import('vitest/browser')
      await render(<Phone />)
      await focus(input())

      await act(async () => browserUser.keyboard(PHONE_FULL))
      await settle()

      expect(input().value).toBe(PHONE_TEXT)
      expect(hidden().value).toBe(PHONE_FULL)
    })

    it('deletes the digit before a literal with the real Backspace key', async () => {
      const { userEvent: browserUser } = await import('vitest/browser')
      await render(<Phone rootProps={{ defaultValue: '5551234' }} />)
      await focus(input())
      await select(input(), 6)

      await act(async () => browserUser.keyboard('{Backspace}'))
      await settle()

      expect(input().value).toBe('(551) 234')
    })

    it('restores the value and the caret with real Ctrl+Z then Ctrl+Shift+Z', async () => {
      const { userEvent: browserUser } = await import('vitest/browser')
      await render(<Phone />)
      await focus(input())
      await act(async () => browserUser.keyboard('555'))
      await settle()
      expect(input().value).toBe('(555')

      await act(async () => browserUser.keyboard('{Control>}z{/Control}'))
      await settle()
      expect(input().value).toBe('(55')
      expect(selection(input())).toEqual([3, 3])
      await act(async () => browserUser.keyboard('{Control>}{Shift>}z{/Shift}{/Control}'))
      await settle()

      expect(input().value).toBe('(555')
      expect(selection(input())).toEqual([4, 4])
    })

    it('conforms a real paste from the clipboard', async () => {
      const { userEvent: browserUser } = await import('vitest/browser')
      await render(<Phone />)
      const source = plainInput()
      setNativeValue(source, PHONE_TEXT)
      await focus(source)
      await act(async () => {
        source.select()
      })
      await act(async () => browserUser.copy())
      await focus(input())

      await act(async () => browserUser.paste())
      await settle()

      expect(hidden().value).toBe(PHONE_FULL)
      expect(input().value).toBe(PHONE_TEXT)
    })

    it('puts 123 on the clipboard and removes it from the value with a real cut', async () => {
      const { userEvent: browserUser } = await import('vitest/browser')
      await render(<Phone rootProps={{ defaultValue: PHONE_FULL }} />)
      const target = plainInput()
      await focus(input())
      await select(input(), 6, 9)

      await act(async () => browserUser.cut())
      await settle()
      expect(hidden().value).toBe('5554567')
      expect(input().value).toBe('(555) 456-7')
      await focus(target)
      await act(async () => browserUser.paste())

      await waitFor(() => {
        expect(target.value).toBe('123')
      })
    })
  })

  describe.skipIf(!isJSDOM)('warnings', () => {
    useWarningClock()

    it('warns for type="email" and renders type="text"', async () => {
      await expect(async () => {
        await render(<Phone inputProps={{ type: 'email' }} />)
        await flushWarnings()
      }).toWarnDev(TYPE_REFUSED)

      expect(input()).toHaveAttribute('type', 'text')
    })

    it.each([
      { name: 'name', props: { name: 'other' }, attribute: 'name' },
      { name: 'required', props: { required: true }, attribute: 'required' },
      { name: 'pattern', props: { pattern: '\\d*' }, attribute: 'pattern' },
      { name: 'maxLength', props: { maxLength: 5 }, attribute: 'maxlength' },
    ])('warns for $name on the Input and does not write it', async ({ name, props, attribute }) => {
      await expect(async () => {
        await render(<Phone inputProps={props} />)
        await flushWarnings()
      }).toWarnDev(inputPropWarning(name))

      expect(input()).not.toHaveAttribute(attribute)
    })

    it('warns for an empty mask and for a mask with no slot', async () => {
      await expect(async () => {
        await render(<Phone rootProps={{ mask: '' }} />)
        await flushWarnings()
      }).toWarnDev(NO_SLOT)

      await expect(async () => {
        await render(<Phone suffix="-literal" rootProps={{ mask: '()-' }} />)
        await flushWarnings()
      }).toWarnDev(NO_SLOT)
    })

    it('warns for a token pattern with the i flag and writes no hidden pattern', async () => {
      await expect(async () => {
        await render(<Phone rootProps={{ mask: '###', tokens: { '#': { pattern: /\d/i } } }} />)
        await flushWarnings()
      }).toWarnDev(TOKEN_FLAG)

      expect(hidden()).not.toHaveAttribute('pattern')
    })

    it('warns for Unstable when a third resolution still differs', async () => {
      await render(<Unstable />)
      await focus(input())

      await expect(async () => {
        await typeKeys(input(), '1')
        await flushWarnings()
      }).toWarnDev(UNSETTLED_MASK)
    })

    it('warns for value without onValueChange', async () => {
      await expect(async () => {
        await render(<Phone rootProps={{ value: '555' }} />)
        await flushWarnings()
      }).toWarnDev(UNHANDLED_VALUE)
    })

    it('warns nothing for Phone', async () => {
      await expect(async () => {
        await render(<Phone />)
        await flushWarnings()
      }).not.toWarnDev()
    })
  })

  describe('unmount', () => {
    it('fires nothing after unmount: no reset handling, no fallback conform, no composition commit', async () => {
      const outside = outsideForm('outside-form')
      const onValueChange = vi.fn()
      const { unmount } = await render(
        <Phone rootProps={{ form: 'outside-form', defaultValue: '555', onValueChange }} />,
      )
      await focus(input())
      await caretAtEnd(input())
      await typeKeys(input(), '1')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      const detached = input()
      const session = composition(detached)
      await session.start()
      await session.update('9')
      unmount()

      await expect(async () => {
        await expect(async () => {
          outside.reset()
          await afterTasks()
          await inputOnly(detached, '617 253 5702')
          await session.end('9')
          await afterTasks()
        }).not.toErrorDev()
      }).not.toWarnDev()

      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('types normally when remounted in Strict Mode', async () => {
      const onValueChange = vi.fn()
      await render(
        <React.StrictMode>
          <InForm rootProps={{ onValueChange }} />
        </React.StrictMode>,
      )
      await focus(input())

      await typeKeys(input(), '555')

      expect(values(onValueChange)).toEqual(['5', '55', '555'])
      expect(input().value).toBe('(555')
    })

    it('leaves the other Root as it was on a reset of one form', async () => {
      await render(<Two />)
      await focus(input())
      await typeKeys(input(), '5')
      await focus(input('-2'))
      await typeKeys(input('-2'), '7')

      await resetForm(form())

      expect(input().value).toBe('')
      expect(input('-2').value).toBe('(7')
      expect(entries(form('-2'))).toEqual([['phone', '7']])
    })

    it('keeps each Root’s history its own', async () => {
      await render(<Two />)
      await focus(input())
      await typeKeys(input(), '5')
      await focus(input('-2'))
      await typeKeys(input('-2'), '7')
      await focus(input())

      expect(await keyDown(input(), undoKeys(false))).toBe(true)

      expect(input().value).toBe('')
      expect(input('-2').value).toBe('(7')
    })

    it('throws nothing when the Root unmounts, mounts and unmounts again, and a beforeinput on the detached Input is not prevented', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Toggled rootProps={{ onValueChange }} />)
      let detached: HTMLInputElement | null = null

      await expect(async () => {
        await expect(async () => {
          await user.click(byTestId('toggle'))
          await user.click(byTestId('toggle'))
          await focus(input())
          await typeKeys(input(), '5')
          detached = input()
          await user.click(byTestId('toggle'))
        }).not.toErrorDev()
      }).not.toWarnDev()

      expect(values(onValueChange)).toEqual(['5'])
      expect(screen.queryByTestId('input')).toBe(null)
      expect(dispatchBeforeInput(detached!, 'insertText', { data: '1' })).toBe(true)
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })
  })
})
