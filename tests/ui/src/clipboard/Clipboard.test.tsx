import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { createRenderer } from '#test-utils'
import { screen, waitFor } from '@mui/internal-test-utils'
import {
  Async,
  Basic,
  Controlled,
  Disabled,
  IndicatorPlainText,
  IndicatorText,
  PARTS,
  Silent,
  SyncFunction,
  TextTrigger,
  Timeout,
  Two,
  URL_VALUE,
  announced,
  ariaAttributes,
  copyFrom,
  countClipboardReads,
  deferred,
  indicator,
  input,
  label,
  lastDetails,
  part,
  press,
  pressAndRecord,
  reasons,
  region,
  removeClipboard,
  root,
  settle,
  statusAttributes,
  statuses,
  stubClipboard,
  tick,
  trigger,
  useTimeoutTimers,
  valuePart,
} from './fixtures'

/**
 * The behavior tests of Clipboard. Upstream has no copy component, so this file is the spec
 * (decision 57, `docs/design/log/clipboard.md`: the rows, the API and the neutral suite plan, on
 * top of `clipboard-research.md`): it is written once in the neutral form and runs on every
 * adapter and on the React mirror.
 *
 * The clipboard is a stub installed after each render (`stubClipboard`, `removeClipboard`): the
 * renderer's user-event puts its own clipboard on `navigator`, so no test relies on what the
 * environment has. The `timeout` tests fake `setTimeout` and press with a script click.
 */

const FORBIDDEN_TRIGGER_ATTRIBUTES = [
  'aria-pressed',
  'aria-live',
  'aria-busy',
  'aria-describedby',
  'aria-controls',
  'aria-disabled',
  'disabled',
]

const stateClass = (state: any) => `status-${state.status} disabled-${state.disabled}`

const notAllowed = () => new DOMException('Write permission denied.', 'NotAllowedError')

describe('<Clipboard />', () => {
  const { render, renderToString } = createRenderer()

  describe('markup', () => {
    it('renders the Root as a div with no role and no ARIA', async () => {
      await render(<Basic />)

      expect(root().tagName).toBe('DIV')
      expect(root()).not.toHaveAttribute('role')
      expect(ariaAttributes(root())).toEqual([])
    })

    it('renders the Label as a label for the Input', async () => {
      await render(<Basic />)

      expect(label().tagName).toBe('LABEL')
      expect(label().id).not.toBe('')
      expect(input().id).not.toBe('')
      expect(label().getAttribute('for')).toBe(input().id)
    })

    it('renders the Input as a read-only text field named by the Label, holding the value', async () => {
      await render(<Basic />)

      expect(input().tagName).toBe('INPUT')
      expect(input()).toHaveAttribute('type', 'text')
      expect(input().readOnly).toBe(true)
      expect(input().value).toBe(URL_VALUE)
      expect(input()).not.toHaveAttribute('aria-labelledby')
      expect(screen.getByRole('textbox', { name: 'Share link' })).toBe(input())
    })

    it('renders the Trigger as a type="button" button', async () => {
      await render(<Basic />)

      expect(trigger().tagName).toBe('BUTTON')
      expect(trigger()).toHaveAttribute('type', 'button')
      expect(trigger().id).not.toBe('')
    })

    it('renders the Indicator as an aria-hidden span', async () => {
      await render(<Basic />)

      expect(indicator().tagName).toBe('SPAN')
      expect(indicator()).toHaveAttribute('aria-hidden', 'true')
      expect(indicator().parentElement).toBe(trigger())
    })

    it('renders the status region as the Root’s last child: a polite, atomic status, empty', async () => {
      await render(<Basic />)

      expect(root().querySelectorAll('[role="status"]')).toHaveLength(1)
      expect(region()).toBe(root().querySelector('[role="status"]'))
      expect(region().tagName).toBe('DIV')
      expect(region()).toHaveAttribute('aria-live', 'polite')
      expect(region()).toHaveAttribute('aria-atomic', 'true')
      expect(region().textContent).toBe('')
      expect(region().contains(trigger())).toBe(false)
    })

    it('renders one status region per Root', async () => {
      await render(<Two />)

      expect(root().querySelectorAll('[role="status"]')).toHaveLength(1)
      expect(root('-2').querySelectorAll('[role="status"]')).toHaveLength(1)
      expect(region()).not.toBe(region('-2'))
    })

    it('writes none of aria-pressed, aria-live, aria-busy, aria-describedby, aria-controls, aria-disabled or disabled on the Trigger', async () => {
      await render(<Basic />)

      for (const name of FORBIDDEN_TRIGGER_ATTRIBUTES) {
        expect(trigger()).not.toHaveAttribute(name)
      }
    })
  })

  describe("the Trigger's name", () => {
    it('is "Copy" and the Label for an icon-only Trigger: aria-label "Copy", aria-labelledby itself and the Label', async () => {
      await render(<Basic />)

      expect(trigger()).toHaveAttribute('aria-label', 'Copy')
      expect(trigger()).toHaveAttribute('aria-labelledby', `${trigger().id} ${label().id}`)
      expect(screen.getByRole('button', { name: 'Copy Share link' })).toBe(trigger())
    })

    it('is the Trigger’s text and the Label when the Trigger has text, with no aria-label', async () => {
      await render(<TextTrigger />)

      expect(trigger()).not.toHaveAttribute('aria-label')
      expect(trigger()).toHaveAttribute('aria-labelledby', `${trigger().id} ${label().id}`)
      expect(screen.getByRole('button', { name: 'Copy link Share link' })).toBe(trigger())
    })

    it('ignores the text inside the aria-hidden Indicator', async () => {
      const { user } = await render(<IndicatorText />)
      stubClipboard()

      expect(indicator().textContent).toBe('Copy')
      expect(trigger()).toHaveAttribute('aria-label', 'Copy')
      expect(screen.getByRole('button', { name: 'Copy Share link' })).toBe(trigger())
      await user.click(trigger())
      await waitFor(() => expect(indicator().textContent).toBe('Copied'))
      expect(trigger()).toHaveAttribute('aria-label', 'Copy')
      expect(screen.getByRole('button', { name: 'Copy Share link' })).toBe(trigger())
    })

    it('ignores the plain text inside the aria-hidden Indicator', async () => {
      const { user } = await render(<IndicatorPlainText />)
      stubClipboard()

      expect(indicator().textContent).toBe('Copy')
      expect(indicator()).toHaveAttribute('aria-hidden', 'true')
      expect(trigger()).toHaveAttribute('aria-label', 'Copy')
      expect(screen.getByRole('button', { name: 'Copy Share link' })).toBe(trigger())
      await user.click(trigger())
      await waitFor(() => expect(root()).toHaveAttribute('data-copied'))
      expect(trigger()).toHaveAttribute('aria-label', 'Copy')
      expect(screen.getByRole('button', { name: 'Copy Share link' })).toBe(trigger())
    })

    it('is "Copy" alone without a Label, with no aria-labelledby', async () => {
      await render(<Basic noLabel />)

      expect(trigger()).toHaveAttribute('aria-label', 'Copy')
      expect(trigger()).not.toHaveAttribute('aria-labelledby')
      expect(screen.getByRole('button', { name: 'Copy' })).toBe(trigger())
    })

    it('is the Trigger’s text alone without a Label, with no aria-label or aria-labelledby', async () => {
      await render(<TextTrigger noLabel />)

      expect(ariaAttributes(trigger())).toEqual([])
      expect(screen.getByRole('button', { name: 'Copy link' })).toBe(trigger())
    })

    it('uses the aria-label prop instead of "Copy"', async () => {
      await render(<Basic triggerProps={{ 'aria-label': 'Copy URL' }} />)

      expect(trigger()).toHaveAttribute('aria-label', 'Copy URL')
      expect(trigger()).toHaveAttribute('aria-labelledby', `${trigger().id} ${label().id}`)
      expect(screen.getByRole('button', { name: 'Copy URL Share link' })).toBe(trigger())
    })

    it('uses labels.copy instead of "Copy"', async () => {
      await render(<Basic rootProps={{ labels: { copy: 'Kopieren' } }} />)

      expect(trigger()).toHaveAttribute('aria-label', 'Kopieren')
      expect(screen.getByRole('button', { name: 'Kopieren Share link' })).toBe(trigger())
    })

    it('lets the aria-labelledby prop win over the Label and "Copy"', async () => {
      await render(
        <div>
          <span id="outside">Invite link</span>
          <Basic triggerProps={{ 'aria-labelledby': 'outside' }} />
        </div>,
      )

      expect(trigger()).toHaveAttribute('aria-labelledby', 'outside')
      expect(screen.getByRole('button', { name: 'Invite link' })).toBe(trigger())
    })

    it.each([
      { name: 'copying', outcome: 'pending' as const },
      { name: 'copied', outcome: 'resolve' as const },
      { name: 'failed', outcome: { reject: notAllowed() } },
    ])(
      'keeps the name and writes none of the forbidden attributes while $name',
      async ({ name, outcome }) => {
        const { user } = await render(<Basic />)
        stubClipboard({ outcome })
        const before = trigger().getAttributeNames().toSorted()

        await user.click(trigger())
        await waitFor(() => expect(root()).toHaveAttribute(`data-${name}`))
        expect(screen.getByRole('button', { name: 'Copy Share link' })).toBe(trigger())
        expect(trigger()).toHaveAttribute('aria-label', 'Copy')
        for (const attribute of FORBIDDEN_TRIGGER_ATTRIBUTES) {
          expect(trigger()).not.toHaveAttribute(attribute)
        }
        expect(
          trigger()
            .getAttributeNames()
            .filter((attribute) => !attribute.startsWith('data-'))
            .toSorted(),
        ).toEqual(before.filter((attribute) => !attribute.startsWith('data-')))
      },
    )
  })

  describe('writing', () => {
    it('writes the exact text once, in the click, keeping spaces, a U+3000 and a newline', async () => {
      const text = '  first　second\nthird  '
      const onStatusChange = vi.fn()
      await render(<Basic rootProps={{ value: text, onStatusChange }} />)
      const clipboard = stubClipboard()

      const seen = await pressAndRecord(trigger(), clipboard.writeText)
      expect(seen.calls).toBe(1)
      expect(seen.args).toEqual([[text]])
      await settle()
      expect(clipboard.writeText).toHaveBeenCalledTimes(1)
      expect(clipboard.write).not.toHaveBeenCalled()
      expect(statuses(onStatusChange)).toEqual(['copying', 'copied'])
    })

    it('writes an empty string', async () => {
      const onStatusChange = vi.fn()
      await render(<Basic rootProps={{ value: '', onStatusChange }} />)
      const clipboard = stubClipboard()

      await press(trigger())
      await settle()
      expect(clipboard.writeText).toHaveBeenCalledTimes(1)
      expect(clipboard.writeText).toHaveBeenCalledWith('')
      expect(statuses(onStatusChange)).toEqual(['copying', 'copied'])
    })

    it.each([
      { name: 'Enter', key: '{Enter}' },
      { name: 'Space', key: ' ' },
    ])('writes on $name on the focused Trigger', async ({ key }) => {
      const { user } = await render(<Basic noInput />)
      const clipboard = stubClipboard()

      await user.tab()
      expect(trigger()).toHaveFocus()
      await user.keyboard(key)
      await settle()
      expect(clipboard.writeText).toHaveBeenCalledTimes(1)
      expect(clipboard.writeText).toHaveBeenCalledWith(URL_VALUE)
    })

    it('writes the string of a value function, called in the click once per press and not on render', async () => {
      const value = vi.fn(() => 'from a function')
      const { user } = await render(<SyncFunction value={value} />)
      const clipboard = stubClipboard()
      expect(value).not.toHaveBeenCalled()

      const seen = await pressAndRecord(trigger(), value)
      expect(seen.calls).toBe(1)
      await settle()
      expect(clipboard.writeText).toHaveBeenCalledTimes(1)
      expect(clipboard.writeText).toHaveBeenCalledWith('from a function')
      await waitFor(() => expect(root()).toHaveAttribute('data-copied'))

      await user.click(trigger())
      await settle()
      expect(value).toHaveBeenCalledTimes(2)
      expect(clipboard.writeText).toHaveBeenCalledTimes(2)
    })

    it('shows an empty Input and Value while the value is a function', async () => {
      await render(<SyncFunction value={() => 'hidden'} />)

      expect(input().value).toBe('')
      expect(valuePart().textContent).toBe('')
    })

    it('writes a promise value through write with one ClipboardItem created in the click, its text/plain a Blob of the text', async () => {
      const text = deferred<string>()
      const onStatusChange = vi.fn()
      await render(<Async value={() => text.promise} rootProps={{ onStatusChange }} />)
      const clipboard = stubClipboard()

      const seen = await pressAndRecord(trigger(), clipboard.write)
      expect(seen.calls).toBe(1)
      expect(clipboard.items).toHaveLength(1)
      expect(clipboard.write.mock.calls[0][0]).toEqual([clipboard.items[0]])
      expect(clipboard.items[0].types).toEqual(['text/plain'])
      expect(statuses(onStatusChange)).toEqual(['copying'])

      text.resolve('async text')
      await settle()
      const blob = (await clipboard.items[0].items['text/plain']) as Blob
      expect(blob).toBeInstanceOf(Blob)
      expect(blob.type).toBe('text/plain')
      expect(await blob.text()).toBe('async text')
      expect(clipboard.writeText).not.toHaveBeenCalled()
      expect(statuses(onStatusChange)).toEqual(['copying', 'copied'])
    })

    it.each([
      { name: 'without ClipboardItem', options: { clipboardItem: false } },
      { name: 'without navigator.clipboard.write', options: { write: false } },
    ])('awaits a promise value, then calls writeText $name', async ({ options }) => {
      const text = deferred<string>()
      const onStatusChange = vi.fn()
      await render(<Async value={() => text.promise} rootProps={{ onStatusChange }} />)
      const clipboard = stubClipboard(options)

      await press(trigger())
      await settle()
      expect(clipboard.writeText).not.toHaveBeenCalled()
      expect(clipboard.items).toHaveLength(0)
      expect(statuses(onStatusChange)).toEqual(['copying'])

      text.resolve('async text')
      await settle()
      expect(clipboard.writeText).toHaveBeenCalledTimes(1)
      expect(clipboard.writeText).toHaveBeenCalledWith('async text')
      expect(statuses(onStatusChange)).toEqual(['copying', 'copied'])
    })

    it('calls a promise value function once per press and not on render', async () => {
      const value = vi.fn(() => Promise.resolve('async text'))
      const { user } = await render(<Async value={value} />)
      stubClipboard()
      expect(value).not.toHaveBeenCalled()

      await user.click(trigger())
      await waitFor(() => expect(root()).toHaveAttribute('data-copied'))
      expect(value).toHaveBeenCalledTimes(1)
      await user.click(trigger())
      await waitFor(() => expect(root()).toHaveAttribute('data-copied'))
      expect(value).toHaveBeenCalledTimes(2)
    })

    it('writes on every Root independently', async () => {
      const onFirst = vi.fn()
      const onSecond = vi.fn()
      const { user } = await render(<Two onFirst={onFirst} onSecond={onSecond} />)
      const clipboard = stubClipboard()

      await user.click(trigger('-2'))
      await waitFor(() => expect(root('-2')).toHaveAttribute('data-copied'))
      expect(clipboard.writeText).toHaveBeenCalledWith('second')
      expect(onFirst).not.toHaveBeenCalled()
      expect(root()).not.toHaveAttribute('data-copied')
      expect(announced('-2')).toBe('Copied')
      expect(announced()).toBe('')
    })
  })

  describe('failures', () => {
    it('fails with not-allowed and the error for a NotAllowedError', async () => {
      const error = notAllowed()
      const onStatusChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onStatusChange }} />)
      stubClipboard({ outcome: { reject: error } })

      await user.click(trigger())
      await waitFor(() => expect(onStatusChange).toHaveBeenCalledTimes(2))
      expect(statuses(onStatusChange)).toEqual(['copying', 'failed'])
      expect(lastDetails(onStatusChange).failure).toBe('not-allowed')
      expect(lastDetails(onStatusChange).error).toBe(error)
      expect(root()).toHaveAttribute('data-failed')
    })

    it.each([
      { name: 'an Error', error: new Error('Broken') },
      { name: 'a DOMException of another name', error: new DOMException('No data', 'DataError') },
    ])('fails with write-error and the error for $name', async ({ error }) => {
      const onStatusChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onStatusChange }} />)
      stubClipboard({ outcome: { reject: error } })

      await user.click(trigger())
      await waitFor(() => expect(onStatusChange).toHaveBeenCalledTimes(2))
      expect(statuses(onStatusChange)).toEqual(['copying', 'failed'])
      expect(lastDetails(onStatusChange).failure).toBe('write-error')
      expect(lastDetails(onStatusChange).error).toBe(error)
    })

    it('fails with value-error and the thrown error when the value function throws, without writing or calling it again', async () => {
      const error = new Error('No link yet')
      const value = vi.fn((): string => {
        throw error
      })
      const onStatusChange = vi.fn()
      const { user } = await render(<SyncFunction value={value} rootProps={{ onStatusChange }} />)
      const clipboard = stubClipboard()

      await user.click(trigger())
      await waitFor(() => expect(onStatusChange).toHaveBeenCalledTimes(2))
      expect(statuses(onStatusChange)).toEqual(['copying', 'failed'])
      expect(lastDetails(onStatusChange).failure).toBe('value-error')
      expect(lastDetails(onStatusChange).error).toBe(error)
      expect(value).toHaveBeenCalledTimes(1)
      expect(clipboard.writeText).not.toHaveBeenCalled()
      expect(clipboard.write).not.toHaveBeenCalled()
    })

    it.each([
      { name: 'through write, which rejects with its own NotAllowedError', options: {} },
      { name: 'without ClipboardItem', options: { clipboardItem: false } },
    ])(
      'fails with value-error and the rejection when the value promise rejects, $name',
      async ({ options }) => {
        const error = new Error('Server down')
        const value = vi.fn(() => Promise.reject(error))
        const onStatusChange = vi.fn()
        const { user } = await render(<Async value={value} rootProps={{ onStatusChange }} />)
        const clipboard = stubClipboard(options)

        await user.click(trigger())
        await waitFor(() => expect(onStatusChange).toHaveBeenCalledTimes(2))
        expect(statuses(onStatusChange)).toEqual(['copying', 'failed'])
        expect(lastDetails(onStatusChange).failure).toBe('value-error')
        expect(lastDetails(onStatusChange).error).toBe(error)
        expect(value).toHaveBeenCalledTimes(1)
        expect(clipboard.writeText).not.toHaveBeenCalled()
      },
    )

    it.each([
      { name: 'without navigator.clipboard', remove: true },
      { name: 'without navigator.clipboard.writeText', remove: false },
    ])('fails with unsupported and no error $name, known in the click', async ({ remove }) => {
      const onStatusChange = vi.fn()
      await render(<Basic rootProps={{ onStatusChange }} />)
      if (remove) {
        removeClipboard()
      } else {
        stubClipboard({ writeText: false })
      }

      const seen = await pressAndRecord(trigger(), onStatusChange)
      expect(seen.args.map((call) => call[0])).toEqual(['copying', 'failed'])
      expect(seen.args[1][1].failure).toBe('unsupported')
      expect(seen.args[1][1].error).toBe(undefined)
      expect(seen.args[1][1].reason).toBe('trigger-press')
      await settle()
      expect(onStatusChange).toHaveBeenCalledTimes(2)
      expect(root()).toHaveAttribute('data-failed')
    })

    it('keeps the Trigger enabled and not marked unsupported without navigator.clipboard', async () => {
      await render(<Basic />)
      removeClipboard()
      await settle()

      expect(trigger()).not.toBeDisabled()
      expect(trigger()).not.toHaveAttribute('aria-disabled')
      expect(trigger()).not.toHaveAttribute('data-unsupported')
    })

    it('keeps focus on the Trigger and moves no selection after a failure', async () => {
      const { user } = await render(<Basic />)
      removeClipboard()

      await user.click(trigger())
      await waitFor(() => expect(root()).toHaveAttribute('data-failed'))
      expect(trigger()).toHaveFocus()
      expect(input().selectionStart).toBe(input().selectionEnd)
    })
  })

  describe('status', () => {
    it('is copying right after the press and copied once the write resolves', async () => {
      const { user } = await render(<Basic />)
      const clipboard = stubClipboard({ outcome: 'pending' })

      await user.click(trigger())
      await settle()
      expect(root()).toHaveAttribute('data-copying')
      expect(root()).not.toHaveAttribute('data-copied')
      await clipboard.settle()
      expect(root()).toHaveAttribute('data-copied')
      expect(root()).not.toHaveAttribute('data-copying')
    })

    it('ignores a press while copying: no second write and no event', async () => {
      const value = vi.fn(() => URL_VALUE)
      const onStatusChange = vi.fn()
      await render(<SyncFunction value={value} rootProps={{ onStatusChange }} />)
      const clipboard = stubClipboard({ outcome: 'pending' })

      await press(trigger())
      await settle()
      expect(root()).toHaveAttribute('data-copying')
      await press(trigger())
      await settle()
      expect(clipboard.writeText).toHaveBeenCalledTimes(1)
      expect(value).toHaveBeenCalledTimes(1)
      expect(statuses(onStatusChange)).toEqual(['copying'])
      await clipboard.settle()
      expect(statuses(onStatusChange)).toEqual(['copying', 'copied'])
    })

    it.each([
      { name: 'copied', outcome: 'resolve' as const, next: 'copied' },
      { name: 'failed', outcome: { reject: notAllowed() }, next: 'failed' },
    ])('copies again on a press while $name', async ({ outcome, next }) => {
      const onStatusChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onStatusChange }} />)
      const clipboard = stubClipboard({ outcome })

      await user.click(trigger())
      await waitFor(() => expect(onStatusChange).toHaveBeenCalledTimes(2))
      expect(root()).toHaveAttribute(`data-${next}`)
      await user.click(trigger())
      await waitFor(() => expect(onStatusChange).toHaveBeenCalledTimes(4))
      expect(statuses(onStatusChange)).toEqual(['copying', next, 'copying', next])
      expect(clipboard.writeText).toHaveBeenCalledTimes(2)
    })

    it('keeps copied and fires nothing when the value changes', async () => {
      const onStatusChange = vi.fn()
      const { user } = await render(
        <Controlled next="https://example.com/r/43" rootProps={{ onStatusChange }} />,
      )
      stubClipboard()

      await user.click(trigger())
      await waitFor(() => expect(root()).toHaveAttribute('data-copied'))
      await user.click(screen.getByTestId('change'))
      expect(input().value).toBe('https://example.com/r/43')
      expect(root()).toHaveAttribute('data-copied')
      expect(announced()).toBe('Copied')
      expect(statuses(onStatusChange)).toEqual(['copying', 'copied'])
    })

    it('still reports a pending write’s result after the value changes', async () => {
      const onStatusChange = vi.fn()
      const { user } = await render(
        <Controlled next="https://example.com/r/43" rootProps={{ onStatusChange }} />,
      )
      const clipboard = stubClipboard({ outcome: 'pending' })

      await user.click(trigger())
      await user.click(screen.getByTestId('change'))
      expect(input().value).toBe('https://example.com/r/43')
      expect(root()).toHaveAttribute('data-copying')
      await clipboard.settle()
      expect(root()).toHaveAttribute('data-copied')
      expect(statuses(onStatusChange)).toEqual(['copying', 'copied'])
      expect(clipboard.writeText).toHaveBeenCalledWith(URL_VALUE)
    })

    it('drops a pending result after unmount: no event', async () => {
      const onStatusChange = vi.fn()
      const { user, unmount } = await render(<Basic rootProps={{ onStatusChange }} />)
      const clipboard = stubClipboard({ outcome: 'pending' })

      await user.click(trigger())
      expect(statuses(onStatusChange)).toEqual(['copying'])
      unmount()
      await clipboard.settle()
      await settle()
      expect(statuses(onStatusChange)).toEqual(['copying'])
    })

    it('keeps focus on the Trigger through the press, the result and the return to idle', async () => {
      const { user } = await render(<Basic rootProps={{ timeout: 50 }} />)
      stubClipboard()

      await user.click(trigger())
      expect(trigger()).toHaveFocus()
      await waitFor(() => expect(root()).toHaveAttribute('data-copied'))
      expect(trigger()).toHaveFocus()
      await waitFor(() => expect(root()).not.toHaveAttribute('data-copied'))
      expect(trigger()).toHaveFocus()
    })
  })

  describe('prop: onStatusChange', () => {
    it('reports copying, copied and idle with trigger-press, trigger-press and none, the click for the first two', async () => {
      useTimeoutTimers()
      const onStatusChange = vi.fn()
      await render(<Basic rootProps={{ onStatusChange }} />)
      stubClipboard()

      await press(trigger())
      await settle()
      await tick(2000)
      expect(statuses(onStatusChange)).toEqual(['copying', 'copied', 'idle'])
      expect(reasons(onStatusChange)).toEqual(['trigger-press', 'trigger-press', 'none'])
      const [copying, copied, idle] = onStatusChange.mock.calls.map((call) => call[1])
      expect(copying.event).toBeInstanceOf(Event)
      expect(copying.event.type).toBe('click')
      expect(copied.event).toBe(copying.event)
      expect(idle.event).toBeInstanceOf(Event)
      expect(idle.event.type).toBe('base-ui')
      expect(copied.failure).toBe(undefined)
      expect(copied.error).toBe(undefined)
    })

    it('reports failed with the click, the failure and the error, then idle', async () => {
      useTimeoutTimers()
      const error = notAllowed()
      const onStatusChange = vi.fn()
      await render(<Basic rootProps={{ onStatusChange }} />)
      stubClipboard({ outcome: { reject: error } })

      await press(trigger())
      await settle()
      await tick(2000)
      expect(statuses(onStatusChange)).toEqual(['copying', 'failed', 'idle'])
      expect(reasons(onStatusChange)).toEqual(['trigger-press', 'trigger-press', 'none'])
      const failed = onStatusChange.mock.calls[1][1]
      expect(failed.event).toBe(onStatusChange.mock.calls[0][1].event)
      expect(failed.failure).toBe('not-allowed')
      expect(failed.error).toBe(error)
    })

    it('reports input-copy with the copy event for a copy from the Input', async () => {
      const onStatusChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onStatusChange }} />)
      const clipboard = stubClipboard()
      let copyEvent: Event | undefined
      input().addEventListener('copy', (event) => {
        copyEvent = event
      })
      onTestFinished(() => {
        copyEvent = undefined
      })

      await user.tab()
      await copyFrom(input())
      expect(statuses(onStatusChange)).toEqual(['copied'])
      expect(reasons(onStatusChange)).toEqual(['input-copy'])
      expect(lastDetails(onStatusChange).event).toBe(copyEvent)
      expect(clipboard.writeText).not.toHaveBeenCalled()
    })
  })

  describe('prop: timeout', () => {
    it.each([
      { name: 'copied', outcome: 'resolve' as const },
      { name: 'failed', outcome: { reject: notAllowed() } },
    ])(
      'returns from $name to idle 2000 ms after the result, not before',
      async ({ name, outcome }) => {
        useTimeoutTimers()
        await render(<Basic />)
        stubClipboard({ outcome })

        await press(trigger())
        await settle()
        expect(root()).toHaveAttribute(`data-${name}`)
        await tick(1999)
        expect(root()).toHaveAttribute(`data-${name}`)
        await tick(1)
        expect(root()).not.toHaveAttribute(`data-${name}`)
        expect(statusAttributes(root())).toEqual([])
      },
    )

    it('returns to idle after 500 ms with timeout 500', async () => {
      useTimeoutTimers()
      await render(<Timeout timeout={500} />)
      stubClipboard()

      await press(trigger())
      await settle()
      await tick(499)
      expect(root()).toHaveAttribute('data-copied')
      await tick(1)
      expect(root()).not.toHaveAttribute('data-copied')
    })

    it.each([
      { name: '0', timeout: 0 },
      { name: '-1', timeout: -1 },
    ])('returns to idle on the next task with timeout $name', async ({ timeout }) => {
      useTimeoutTimers()
      const onStatusChange = vi.fn()
      await render(<Timeout timeout={timeout} rootProps={{ onStatusChange }} />)
      stubClipboard()

      await press(trigger())
      await settle()
      expect(statuses(onStatusChange)).toEqual(['copying', 'copied'])
      await tick(0)
      expect(statuses(onStatusChange)).toEqual(['copying', 'copied', 'idle'])
    })

    it.each([
      { name: 'Infinity', timeout: Infinity },
      { name: 'a delay over 2147483647 ms', timeout: 2147483648 },
    ])('keeps copied until the next press with $name', async ({ timeout }) => {
      useTimeoutTimers()
      const onStatusChange = vi.fn()
      await render(<Timeout timeout={timeout} rootProps={{ onStatusChange }} />)
      stubClipboard()

      await press(trigger())
      await settle()
      await tick(0)
      await tick(3_000_000_000)
      expect(root()).toHaveAttribute('data-copied')
      expect(statuses(onStatusChange)).toEqual(['copying', 'copied'])

      await press(trigger())
      await settle()
      expect(statuses(onStatusChange)).toEqual(['copying', 'copied', 'copying', 'copied'])
    })

    it('returns to idle after 2147483647 ms with timeout 2147483647', async () => {
      useTimeoutTimers()
      await render(<Timeout timeout={2147483647} />)
      stubClipboard()

      await press(trigger())
      await settle()
      await tick(2147483646)
      expect(root()).toHaveAttribute('data-copied')
      await tick(1)
      expect(root()).not.toHaveAttribute('data-copied')
    })

    it('restarts the timer with the new result on a press while copied, and clears it while copying', async () => {
      useTimeoutTimers()
      const onStatusChange = vi.fn()
      await render(<Basic rootProps={{ onStatusChange }} />)
      const clipboard = stubClipboard({ outcome: 'pending' })

      await press(trigger())
      await clipboard.settle()
      await tick(1500)
      await press(trigger())
      await settle()
      await tick(1000)
      expect(root()).toHaveAttribute('data-copying')
      await clipboard.settle()
      await tick(1999)
      expect(root()).toHaveAttribute('data-copied')
      await tick(1)
      expect(root()).not.toHaveAttribute('data-copied')
      expect(statuses(onStatusChange)).toEqual(['copying', 'copied', 'copying', 'copied', 'idle'])
    })

    it('runs the timer of a copy from the Input', async () => {
      useTimeoutTimers()
      await render(<Basic />)
      stubClipboard()

      input().focus()
      input().setSelectionRange(0, URL_VALUE.length)
      await copyFrom(input())
      expect(root()).toHaveAttribute('data-copied')
      await tick(1999)
      expect(root()).toHaveAttribute('data-copied')
      await tick(1)
      expect(root()).not.toHaveAttribute('data-copied')
    })

    it('clears the timer on unmount', async () => {
      useTimeoutTimers()
      const onStatusChange = vi.fn()
      const { unmount } = await render(<Basic rootProps={{ onStatusChange }} />)
      stubClipboard()

      await press(trigger())
      await settle()
      expect(vi.getTimerCount()).toBeGreaterThan(0)
      unmount()
      await tick(2000)
      expect(statuses(onStatusChange)).toEqual(['copying', 'copied'])
    })
  })

  describe('announcements', () => {
    it('is empty before a press and while copying, then says "Copied" once after the write resolves', async () => {
      const { user } = await render(<Basic />)
      const clipboard = stubClipboard({ outcome: 'pending' })
      const records: MutationRecord[] = []
      const observer = new MutationObserver((list) => records.push(...list))
      observer.observe(region(), { subtree: true, childList: true, characterData: true })
      onTestFinished(() => observer.disconnect())

      expect(region().textContent).toBe('')
      await user.click(trigger())
      await settle()
      expect(root()).toHaveAttribute('data-copying')
      records.push(...observer.takeRecords())
      expect(records).toHaveLength(0)
      expect(region().textContent).toBe('')

      await clipboard.settle()
      records.push(...observer.takeRecords())
      expect(records).toHaveLength(1)
      expect(region().textContent).toBe('Copied')
    })

    it('says "Copy failed" after a failure', async () => {
      const { user } = await render(<Basic />)
      stubClipboard({ outcome: { reject: notAllowed() } })

      await user.click(trigger())
      await waitFor(() => expect(root()).toHaveAttribute('data-failed'))
      expect(announced()).toBe('Copy failed')
    })

    it('says "Copy failed" when unsupported', async () => {
      const { user } = await render(<Basic />)
      removeClipboard()

      await user.click(trigger())
      await waitFor(() => expect(announced()).toBe('Copy failed'))
    })

    it('empties the region on idle', async () => {
      useTimeoutTimers()
      await render(<Basic />)
      stubClipboard()

      await press(trigger())
      await settle()
      expect(announced()).toBe('Copied')
      await tick(2000)
      expect(region().textContent).toBe('')
    })

    it('makes a new mutation when the same message is announced again', async () => {
      const { user } = await render(<Basic />)
      stubClipboard()

      await user.click(trigger())
      await waitFor(() => expect(announced()).toBe('Copied'))
      const records: MutationRecord[] = []
      const observer = new MutationObserver((list) => records.push(...list))
      observer.observe(region(), { subtree: true, childList: true, characterData: true })
      onTestFinished(() => observer.disconnect())

      await user.click(trigger())
      await settle()
      records.push(...observer.takeRecords())
      expect(records.length).toBeGreaterThan(0)
      expect(announced()).toBe('Copied')
    })

    it('announces "Copied" again after the region was emptied on idle', async () => {
      useTimeoutTimers()
      await render(<Basic />)
      stubClipboard()

      await press(trigger())
      await settle()
      await tick(2000)
      expect(region().textContent).toBe('')
      await press(trigger())
      await settle()
      expect(announced()).toBe('Copied')
    })

    it('announces "Copied" for a copy from the Input', async () => {
      const { user } = await render(<Basic />)
      stubClipboard()

      await user.tab()
      await copyFrom(input())
      await settle()
      expect(announced()).toBe('Copied')
    })
  })

  describe('prop: labels', () => {
    it('replaces the announced texts', async () => {
      const { user } = await render(
        <Basic rootProps={{ labels: { copied: 'Link copied', failed: 'Could not copy' } }} />,
      )
      const clipboard = stubClipboard({ outcome: 'pending' })

      await user.click(trigger())
      await clipboard.settle()
      expect(announced()).toBe('Link copied')
      await user.click(trigger())
      await clipboard.settle({ reject: notAllowed() })
      expect(announced()).toBe('Could not copy')
      expect(trigger()).toHaveAttribute('aria-label', 'Copy')
    })

    it('ignores an undefined override', async () => {
      const { user } = await render(
        <Basic rootProps={{ labels: { copy: undefined, copied: undefined } }} />,
      )
      stubClipboard()

      expect(trigger()).toHaveAttribute('aria-label', 'Copy')
      await user.click(trigger())
      await waitFor(() => expect(announced()).toBe('Copied'))
    })

    it('announces nothing on success with copied "", and still "Copy failed" on failure', async () => {
      const { user } = await render(<Silent />)
      const clipboard = stubClipboard({ outcome: 'pending' })

      await user.click(trigger())
      await clipboard.settle()
      expect(root()).toHaveAttribute('data-copied')
      expect(region().textContent).toBe('')
      await user.click(trigger())
      await clipboard.settle({ reject: notAllowed() })
      expect(announced()).toBe('Copy failed')
    })

    it('announces nothing on failure with failed ""', async () => {
      const { user } = await render(<Basic rootProps={{ labels: { failed: '' } }} />)
      stubClipboard({ outcome: { reject: notAllowed() } })

      await user.click(trigger())
      await waitFor(() => expect(root()).toHaveAttribute('data-failed'))
      await settle()
      expect(region().textContent).toBe('')
    })
  })

  describe('Input', () => {
    it('selects its whole value on focus', async () => {
      const { user } = await render(<Basic />)

      await user.tab()
      expect(input()).toHaveFocus()
      expect(input().selectionStart).toBe(0)
      expect(input().selectionEnd).toBe(URL_VALUE.length)
    })

    it('sets copied for a native copy with a selection, writing nothing itself', async () => {
      const { user } = await render(<Basic />)
      const clipboard = stubClipboard()

      await user.tab()
      expect(root()).not.toHaveAttribute('data-copied')
      await copyFrom(input())
      expect(root()).toHaveAttribute('data-copied')
      expect(clipboard.writeText).not.toHaveBeenCalled()
      expect(clipboard.write).not.toHaveBeenCalled()
    })

    it('counts a partial selection', async () => {
      const onStatusChange = vi.fn()
      await render(<Basic rootProps={{ onStatusChange }} />)
      stubClipboard()

      input().focus()
      input().setSelectionRange(0, 5)
      await copyFrom(input())
      expect(statuses(onStatusChange)).toEqual(['copied'])
    })

    it('ignores a native copy with an empty selection', async () => {
      const onStatusChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onStatusChange }} />)
      stubClipboard()

      await user.tab()
      input().setSelectionRange(3, 3)
      await copyFrom(input())
      await settle()
      expect(onStatusChange).not.toHaveBeenCalled()
      expect(root()).not.toHaveAttribute('data-copied')
      expect(region().textContent).toBe('')
    })

    it('ignores a native copy while copying', async () => {
      const onStatusChange = vi.fn()
      await render(<Basic rootProps={{ onStatusChange }} />)
      stubClipboard({ outcome: 'pending' })

      await press(trigger())
      input().focus()
      input().setSelectionRange(0, URL_VALUE.length)
      await copyFrom(input())
      await settle()
      expect(statuses(onStatusChange)).toEqual(['copying'])
    })

    it('ignores a native copy while disabled, and stays focusable, read-only and not disabled', async () => {
      const onStatusChange = vi.fn()
      const { user } = await render(<Disabled rootProps={{ onStatusChange }} />)
      stubClipboard()

      await user.tab()
      expect(input()).toHaveFocus()
      expect(input()).not.toBeDisabled()
      expect(input().readOnly).toBe(true)
      expect(input().selectionEnd).toBe(URL_VALUE.length)
      await copyFrom(input())
      await settle()
      expect(onStatusChange).not.toHaveBeenCalled()
      expect(root()).not.toHaveAttribute('data-copied')
    })
  })

  describe('Value', () => {
    it('renders a span with no role and no ARIA, holding the value', async () => {
      await render(<Basic />)

      expect(valuePart().tagName).toBe('SPAN')
      expect(valuePart()).not.toHaveAttribute('role')
      expect(ariaAttributes(valuePart())).toEqual([])
      expect(valuePart().textContent).toBe(URL_VALUE)
    })

    it('shows its children instead of the value', async () => {
      await render(<Basic valueProps={{ children: 'example.com/r/42' }} />)

      expect(valuePart().textContent).toBe('example.com/r/42')
    })

    it('follows a new value', async () => {
      const { user } = await render(<Controlled next="https://example.com/r/43" />)

      await user.click(screen.getByTestId('change'))
      expect(valuePart().textContent).toBe('https://example.com/r/43')
    })
  })

  describe('prop: disabled', () => {
    it('disables the Trigger, and a press writes nothing', async () => {
      const onStatusChange = vi.fn()
      const { user } = await render(<Disabled rootProps={{ onStatusChange }} />)
      const clipboard = stubClipboard()

      expect(trigger()).toBeDisabled()
      await user.click(trigger())
      await settle()
      expect(clipboard.writeText).not.toHaveBeenCalled()
      expect(onStatusChange).not.toHaveBeenCalled()
    })

    it('ignores a press on a Trigger focusable when disabled', async () => {
      const onStatusChange = vi.fn()
      const { user } = await render(
        <Disabled
          noInput
          triggerProps={{ focusableWhenDisabled: true }}
          rootProps={{ onStatusChange }}
        />,
      )
      const clipboard = stubClipboard()

      expect(trigger()).toHaveAttribute('aria-disabled', 'true')
      await user.tab()
      expect(trigger()).toHaveFocus()
      await user.keyboard('{Enter}')
      await user.keyboard(' ')
      await press(trigger())
      await settle()
      expect(clipboard.writeText).not.toHaveBeenCalled()
      expect(onStatusChange).not.toHaveBeenCalled()
    })

    it('sets data-disabled on every part', async () => {
      await render(<Disabled />)

      for (const name of PARTS) {
        expect(part(name)).toHaveAttribute('data-disabled')
      }
    })

    it('writes no data-disabled when enabled', async () => {
      await render(<Basic />)

      for (const name of PARTS) {
        expect(part(name)).not.toHaveAttribute('data-disabled')
      }
    })

    it('runs out a status already shown', async () => {
      const { user, setProps } = await render(<Basic rootProps={{ timeout: 50 }} />)
      stubClipboard()

      await user.click(trigger())
      await waitFor(() => expect(root()).toHaveAttribute('data-copied'))
      await setProps({ rootProps: { timeout: 50, disabled: true } })
      expect(root()).toHaveAttribute('data-copied')
      expect(trigger()).toBeDisabled()
      await waitFor(() => expect(root()).not.toHaveAttribute('data-copied'))
    })
  })

  describe('data attributes and state', () => {
    it.each([
      { name: 'copying', outcome: 'pending' as const },
      { name: 'copied', outcome: 'resolve' as const },
      { name: 'failed', outcome: { reject: notAllowed() } },
    ])('sets data-$name alone on every part', async ({ name, outcome }) => {
      const { user } = await render(<Basic />)
      stubClipboard({ outcome })

      for (const partName of PARTS) {
        expect(statusAttributes(part(partName))).toEqual([])
      }
      await user.click(trigger())
      await waitFor(() => expect(root()).toHaveAttribute(`data-${name}`))
      for (const partName of PARTS) {
        expect(statusAttributes(part(partName))).toEqual([`data-${name}`])
      }
    })

    it('passes the status and disabled to every part’s className function', async () => {
      const { user, setProps } = await render(
        <Basic
          rootProps={{ className: stateClass }}
          labelProps={{ className: stateClass }}
          inputProps={{ className: stateClass }}
          valueProps={{ className: stateClass }}
          triggerProps={{ className: stateClass }}
          indicatorProps={{ className: stateClass }}
        />,
      )
      const clipboard = stubClipboard({ outcome: 'pending' })

      for (const name of PARTS) {
        expect(part(name)).toHaveClass('status-idle', 'disabled-false')
      }
      await user.click(trigger())
      await settle()
      for (const name of PARTS) {
        expect(part(name)).toHaveClass('status-copying')
      }
      await clipboard.settle()
      for (const name of PARTS) {
        expect(part(name)).toHaveClass('status-copied')
      }
      await setProps({
        rootProps: { className: stateClass, disabled: true },
        labelProps: { className: stateClass },
        inputProps: { className: stateClass },
        valueProps: { className: stateClass },
        triggerProps: { className: stateClass },
        indicatorProps: { className: stateClass },
      })
      for (const name of PARTS) {
        expect(part(name)).toHaveClass('disabled-true')
      }
    })

    it('renders the Indicator’s content from the state through render', async () => {
      const { user } = await render(<IndicatorText />)
      stubClipboard({ outcome: { reject: notAllowed() } })

      expect(indicator().textContent).toBe('Copy')
      expect(indicator()).toHaveAttribute('aria-hidden', 'true')
      await user.click(trigger())
      await waitFor(() => expect(root()).toHaveAttribute('data-failed'))
      expect(indicator().textContent).toBe('Copy')
    })
  })

  describe('server rendering', () => {
    it('renders idle with the Trigger’s aria-label, an enabled Trigger and an empty region, reading no clipboard', async () => {
      const reads = countClipboardReads()
      const { container } = await renderToString(<Basic />)
      const server = (testId: string) =>
        container.querySelector<HTMLElement>(`[data-testid="${testId}"]`)!

      expect(reads.count).toBe(0)
      expect(server('trigger')).toHaveAttribute('aria-label', 'Copy')
      expect(server('trigger')).not.toHaveAttribute('disabled')
      const status = server('root').lastElementChild!
      expect(status).toHaveAttribute('role', 'status')
      expect(status).toHaveAttribute('aria-live', 'polite')
      expect(status.textContent).toBe('')
      for (const name of PARTS) {
        expect(statusAttributes(server(name))).toEqual([])
      }
      expect((server('input') as HTMLInputElement).value).toBe(URL_VALUE)
    })

    it('writes no aria-label on a Trigger with text', async () => {
      const { container } = await renderToString(<TextTrigger />)

      expect(container.querySelector('[data-testid="trigger"]')).not.toHaveAttribute('aria-label')
    })
  })
})
