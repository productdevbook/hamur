import * as React from 'react'
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import * as SpotlightModule from '@base-ui/react/spotlight'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import { createRenderer } from '#test-utils'
import { reset as resetLoggedWarnings } from '../../../../packages/ui-utils/src/warn'

/**
 * Upstream has no Spotlight: decision 88 (`docs/design/log/spotlight.md`, rows 1 to 37) and the
 * API of 2026-11-23 are the spec. The module is read through its namespace: an adapter without
 * the port gets the unported stub, which has no `Spotlight`, and the suite skips.
 */
const Spotlight = (SpotlightModule as Record<string, any>).Spotlight
const ported = Spotlight != null

const COMMANDS = [
  {
    value: 'Navigation',
    items: [
      { id: 'go-dashboard', label: 'Go to Dashboard' },
      { id: 'go-projects', label: 'Go to Projects' },
      { id: 'go-settings', label: 'Go to Settings' },
    ],
  },
  {
    value: 'Actions',
    items: [
      { id: 'create-project', label: 'Create project' },
      { id: 'invite', label: 'Invite teammate' },
      { id: 'toggle-theme', label: 'Toggle theme' },
      { id: 'copy-link', label: 'Copy link' },
    ],
  },
]

const DESCRIPTION = 'Type to filter. Enter runs a command, Escape closes.'

interface PaletteProps {
  rootProps?: Record<string, any>
  popupProps?: Record<string, any>
  statusProps?: Record<string, any>
  onRun?: (id: string) => void
  /** Commands whose Item keeps the palette open. */
  keepOpen?: string[]
  title?: boolean
  close?: boolean
  /** Renders the Empty and the Status inside the List. */
  regionsInList?: boolean
  handle?: any
  closeRef?: React.Ref<HTMLButtonElement>
  /** Rendered in the Popup before the Input, so Dialog's own initial focus would land on it. */
  leading?: React.ReactNode
}

function Palette(props: PaletteProps) {
  const { title = true, close = true, keepOpen = [] } = props
  const regions = (
    <React.Fragment>
      <Spotlight.Empty data-testid="empty">No commands match.</Spotlight.Empty>
      <Spotlight.Status data-testid="status" {...props.statusProps}>
        Results
      </Spotlight.Status>
    </React.Fragment>
  )
  return (
    <div>
      <button type="button" data-testid="before">
        Before
      </button>
      <Spotlight.Root items={COMMANDS} handle={props.handle} {...props.rootProps}>
        <Spotlight.Trigger data-testid="trigger" handle={props.handle}>
          Open command palette
        </Spotlight.Trigger>
        <Spotlight.Portal>
          <Spotlight.Backdrop data-testid="backdrop" />
          <Spotlight.Popup data-testid="popup" {...props.popupProps}>
            {title ? <Spotlight.Title>Command palette</Spotlight.Title> : null}
            <Spotlight.Description>{DESCRIPTION}</Spotlight.Description>
            {props.leading}
            <label>
              Search commands
              <Spotlight.Input data-testid="input" />
            </label>
            {props.regionsInList ? null : regions}
            <Spotlight.List data-testid="list">
              <Spotlight.Collection>
                {(group: (typeof COMMANDS)[number]) => (
                  <Spotlight.Group key={group.value} items={group.items}>
                    <Spotlight.GroupLabel>{group.value}</Spotlight.GroupLabel>
                    <Spotlight.Collection>
                      {(command: (typeof COMMANDS)[number]['items'][number]) => (
                        <Spotlight.Item
                          key={command.id}
                          value={command}
                          closeOnClick={!keepOpen.includes(command.id)}
                          onClick={() => props.onRun?.(command.id)}
                        >
                          {command.label}
                        </Spotlight.Item>
                      )}
                    </Spotlight.Collection>
                  </Spotlight.Group>
                )}
              </Spotlight.Collection>
              {props.regionsInList ? regions : null}
            </Spotlight.List>
            {close ? (
              <Spotlight.Close data-testid="close" ref={props.closeRef}>
                Close
              </Spotlight.Close>
            ) : null}
          </Spotlight.Popup>
        </Spotlight.Portal>
      </Spotlight.Root>
    </div>
  )
}

const trigger = () => screen.getByTestId('trigger')
const input = () => screen.getByRole('combobox') as HTMLInputElement
const queryDialog = () => screen.queryByRole('dialog')
const options = () => screen.queryAllByRole('option')
const option = (name: string) => screen.getByRole('option', { name })
const activeOption = () => {
  const id = input().getAttribute('aria-activedescendant')
  return id ? document.getElementById(id) : null
}

const shortcut = (target: Element | Document = document.body) =>
  fireEvent.keyDown(target, { key: 'k', code: 'KeyK', ctrlKey: true })

function collectWarnings() {
  const messages: string[] = []
  const spy = vi.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => {
    messages.push(args.map(String).join(' '))
  })
  onTestFinished(() => {
    spy.mockRestore()
  })
  return messages
}

describe.skipIf(!ported)('<Spotlight />', () => {
  const { render, renderToString } = createRenderer()

  beforeEach(() => {
    globalThis.BASE_UI_ANIMATIONS_DISABLED = true
  })

  afterEach(() => {
    resetLoggedWarnings()
  })

  async function openPalette(props: PaletteProps = {}) {
    const view = await render(<Palette {...props} />)
    await view.user.click(trigger())
    await waitFor(() => {
      expect(queryDialog()).not.toBe(null)
    })
    return view
  }

  describe('roles and names (rows 7 and 9)', () => {
    it('names the dialog by its Title and describes it by its Description', async () => {
      await openPalette()
      const dialog = screen.getByRole('dialog', { name: 'Command palette' })
      const describedBy = dialog.getAttribute('aria-describedby')!
      expect(document.getElementById(describedBy)).toHaveTextContent(DESCRIPTION)
      expect(dialog).not.toHaveAttribute('aria-modal')
    })

    it('renders the Input as an expanded list combobox controlling the listbox', async () => {
      await openPalette()
      const listbox = screen.getByRole('listbox')
      expect(input()).toHaveAccessibleName('Search commands')
      expect(input()).toHaveAttribute('aria-expanded', 'true')
      expect(input()).toHaveAttribute('aria-autocomplete', 'list')
      expect(input()).toHaveAttribute('aria-controls', listbox.id)
    })

    it('labels each group and renders the commands as options', async () => {
      await openPalette()
      const groups = screen.getAllByRole('group')
      expect(groups.map((group) => group.getAttribute('aria-labelledby'))).not.toContain(null)
      expect(
        groups.map(
          (group) => document.getElementById(group.getAttribute('aria-labelledby')!)?.textContent,
        ),
      ).toEqual(['Navigation', 'Actions'])
      expect(options()).toHaveLength(7)
    })

    it('keeps Empty and Status outside the listbox', async () => {
      await openPalette()
      const statuses = screen.getAllByRole('status', { hidden: true })
      expect(statuses).toHaveLength(2)
      for (const status of statuses) {
        expect(status.closest('[role="listbox"]')).toBe(null)
      }
    })
  })

  describe('focus (rows 12 and 13)', () => {
    it('focuses the Input when opened with a click', async () => {
      await openPalette({ leading: <button type="button">Help</button> })
      await waitFor(() => {
        expect(input()).toHaveFocus()
      })
    })

    it('focuses the Input when opened by touch', async () => {
      await render(<Palette leading={<button type="button">Help</button>} />)
      fireEvent.pointerDown(trigger(), { pointerType: 'touch' })
      fireEvent.click(trigger())
      await waitFor(() => {
        expect(input()).toHaveFocus()
      })
    })

    it('returns focus to the Trigger on Escape', async () => {
      const { user } = await openPalette()
      await waitFor(() => {
        expect(input()).toHaveFocus()
      })
      await user.keyboard('[Escape]')
      await waitFor(() => {
        expect(queryDialog()).toBe(null)
      })
      await waitFor(() => {
        expect(trigger()).toHaveFocus()
      })
    })

    it('focuses an element the Popup initialFocus names instead', async () => {
      const target = React.createRef<HTMLButtonElement>()
      await openPalette({ closeRef: target, popupProps: { initialFocus: target } })
      await waitFor(() => {
        expect(screen.getByTestId('close')).toHaveFocus()
      })
    })
  })

  describe('highlight (rows 8 and 14)', () => {
    it('highlights the first command on open and writes aria-selected on it only', async () => {
      await openPalette()
      await waitFor(() => {
        expect(activeOption()).toHaveTextContent('Go to Dashboard')
      })
      expect(option('Go to Dashboard')).toHaveAttribute('data-highlighted')
      for (const item of options()) {
        expect(item.getAttribute('aria-selected')).toBe(
          item.hasAttribute('data-highlighted') ? 'true' : null,
        )
      }
    })

    it('moves aria-selected with the highlight', async () => {
      const { user } = await openPalette()
      await waitFor(() => {
        expect(input()).toHaveFocus()
      })
      await user.keyboard('[ArrowDown]')
      await waitFor(() => {
        expect(activeOption()).toHaveTextContent('Go to Projects')
      })
      expect(option('Go to Projects')).toHaveAttribute('aria-selected', 'true')
      expect(option('Go to Dashboard')).not.toHaveAttribute('aria-selected')
    })

    it('highlights the first match after typing', async () => {
      const { user } = await openPalette()
      await waitFor(() => {
        expect(input()).toHaveFocus()
      })
      await user.keyboard('invite')
      await waitFor(() => {
        expect(options()).toHaveLength(1)
      })
      await waitFor(() => {
        expect(activeOption()).toHaveTextContent('Invite teammate')
      })
    })
  })

  describe('activation (rows 17 and 18)', () => {
    it('runs the highlighted command on Enter and closes with item-press', async () => {
      const onRun = vi.fn()
      const onOpenChange = vi.fn()
      const { user } = await openPalette({ onRun, rootProps: { onOpenChange } })
      await waitFor(() => {
        expect(input()).toHaveFocus()
      })
      await user.keyboard('[ArrowDown]')
      await user.keyboard('[Enter]')
      expect(onRun).toHaveBeenCalledTimes(1)
      expect(onRun).toHaveBeenCalledWith('go-projects')
      await waitFor(() => {
        expect(queryDialog()).toBe(null)
      })
      expect(onOpenChange.mock.calls.at(-1)![0]).toBe(false)
      expect(onOpenChange.mock.calls.at(-1)![1].reason).toBe('item-press')
    })

    it('runs a clicked command and closes', async () => {
      const onRun = vi.fn()
      const { user } = await openPalette({ onRun })
      await user.click(option('Toggle theme'))
      expect(onRun).toHaveBeenCalledWith('toggle-theme')
      await waitFor(() => {
        expect(queryDialog()).toBe(null)
      })
    })

    it('keeps the palette open for an Item with closeOnClick false, and does not fill the Input', async () => {
      const onRun = vi.fn()
      const { user } = await openPalette({ onRun, keepOpen: ['invite'] })
      await waitFor(() => {
        expect(input()).toHaveFocus()
      })
      await user.keyboard('inv')
      await waitFor(() => {
        expect(options()).toHaveLength(1)
      })
      await user.click(option('Invite teammate'))
      expect(onRun).toHaveBeenCalledWith('invite')
      expect(queryDialog()).not.toBe(null)
      expect(input().value).toBe('inv')
    })

    it('keeps the palette open when onOpenChange cancels the item-press close', async () => {
      const onOpenChange = vi.fn((open: boolean, details: any) => {
        if (!open && details.reason === 'item-press') details.cancel()
      })
      const { user } = await openPalette({ rootProps: { onOpenChange } })
      await user.click(option('Copy link'))
      expect(onOpenChange.mock.calls.at(-1)![1].reason).toBe('item-press')
      expect(queryDialog()).not.toBe(null)
    })
  })

  describe('Empty and Status (rows 20 to 22)', () => {
    it('renders Empty only when nothing matches', async () => {
      const { user } = await openPalette()
      await waitFor(() => {
        expect(input()).toHaveFocus()
      })
      expect(screen.getByTestId('empty')).toHaveTextContent('')
      await user.keyboard('zzz')
      await waitFor(() => {
        expect(screen.getByTestId('empty')).toHaveTextContent('No commands match.')
      })
      expect(options()).toHaveLength(0)
    })

    it('renders the Status children only once the query has held for delay', async () => {
      const { user } = await openPalette({ statusProps: { delay: 50 } })
      await waitFor(() => {
        expect(input()).toHaveFocus()
      })
      expect(screen.getByTestId('status')).toHaveTextContent('')
      await user.keyboard('go')
      expect(screen.getByTestId('status')).toHaveTextContent('')
      await waitFor(() => {
        expect(screen.getByTestId('status')).toHaveTextContent('Results')
      })
    })

    it('gives the Status state the count of matching commands', async () => {
      const counts: number[] = []
      const { user } = await openPalette({
        statusProps: {
          delay: 0,
          className: (state: { count: number }) => {
            counts.push(state.count)
            return undefined
          },
        },
      })
      await waitFor(() => {
        expect(input()).toHaveFocus()
      })
      await user.keyboard('go')
      await waitFor(() => {
        expect(counts.at(-1)).toBe(3)
      })
    })

    it('renders no Status children once the query is emptied', async () => {
      const { user } = await openPalette({ statusProps: { delay: 0 } })
      await waitFor(() => {
        expect(input()).toHaveFocus()
      })
      await user.keyboard('go')
      await waitFor(() => {
        expect(screen.getByTestId('status')).toHaveTextContent('Results')
      })
      await user.keyboard('[Backspace][Backspace]')
      expect(input().value).toBe('')
      await act(async () => {
        await new Promise((resolve) => {
          setTimeout(resolve, 50)
        })
      })
      expect(options()).toHaveLength(7)
      expect(screen.getByTestId('status')).toHaveTextContent('')
    })

    it('renders no Status children when nothing matches', async () => {
      const { user } = await openPalette({ statusProps: { delay: 0 } })
      await waitFor(() => {
        expect(input()).toHaveFocus()
      })
      await user.keyboard('zzz')
      await act(async () => {
        await new Promise((resolve) => {
          setTimeout(resolve, 50)
        })
      })
      expect(screen.getByTestId('status')).toHaveTextContent('')
    })

    it('waits 1000 ms by default', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      onTestFinished(() => {
        vi.useRealTimers()
      })
      await render(<Palette rootProps={{ defaultOpen: true }} />)
      fireEvent.change(input(), { target: { value: 'go' } })
      await act(async () => {
        vi.advanceTimersByTime(999)
      })
      expect(screen.getByTestId('status')).toHaveTextContent('')
      await act(async () => {
        vi.advanceTimersByTime(1)
      })
      expect(screen.getByTestId('status')).toHaveTextContent('Results')
    })
  })

  describe('prop: hotkey (row 25)', () => {
    it('writes aria-keyshortcuts on the Trigger', async () => {
      await render(<Palette rootProps={{ hotkey: 'Mod+K' }} />)
      await waitFor(() => {
        expect(trigger()).toHaveAttribute('aria-keyshortcuts')
      })
      expect(['Control+K', 'Meta+K']).toContain(trigger().getAttribute('aria-keyshortcuts'))
    })

    it('opens with the keyboard reason, and closes from the Input preventing the browser action', async () => {
      const onOpenChange = vi.fn()
      await render(<Palette rootProps={{ hotkey: 'Control+K', onOpenChange }} />)
      await waitFor(() => {
        expect(trigger()).toHaveAttribute('aria-keyshortcuts')
      })
      await act(async () => {
        shortcut()
      })
      await waitFor(() => {
        expect(queryDialog()).not.toBe(null)
      })
      expect(onOpenChange.mock.calls[0][1].reason).toBe('keyboard')
      await waitFor(() => {
        expect(input()).toHaveFocus()
      })
      let prevented: boolean | undefined
      const record = (event: KeyboardEvent) => {
        prevented = event.defaultPrevented
      }
      window.addEventListener('keydown', record)
      onTestFinished(() => window.removeEventListener('keydown', record))
      await act(async () => {
        shortcut(input())
      })
      await waitFor(() => {
        expect(queryDialog()).toBe(null)
      })
      expect(prevented).toBe(true)
      expect(onOpenChange.mock.calls.at(-1)![1].reason).toBe('keyboard')
    })

    it('registers nothing without the option', async () => {
      await render(<Palette />)
      await act(async () => {
        shortcut()
      })
      expect(queryDialog()).toBe(null)
      expect(trigger()).not.toHaveAttribute('aria-keyshortcuts')
    })
  })

  describe('closing (rows 11, 27 and 30)', () => {
    it('closes with one Escape while the Input holds a query', async () => {
      const { user } = await openPalette()
      await waitFor(() => {
        expect(input()).toHaveFocus()
      })
      await user.keyboard('go')
      await user.keyboard('[Escape]')
      await waitFor(() => {
        expect(queryDialog()).toBe(null)
      })
    })

    it('closes with Close', async () => {
      const { user } = await openPalette()
      await user.click(screen.getByTestId('close'))
      await waitFor(() => {
        expect(queryDialog()).toBe(null)
      })
    })

    it('starts empty when opened again', async () => {
      const { user } = await openPalette()
      await waitFor(() => {
        expect(input()).toHaveFocus()
      })
      await user.keyboard('go')
      await user.keyboard('[Escape]')
      await waitFor(() => {
        expect(queryDialog()).toBe(null)
      })
      await user.click(trigger())
      await waitFor(() => {
        expect(input()).toHaveFocus()
      })
      expect(input().value).toBe('')
      expect(options()).toHaveLength(7)
    })

    it('clears a controlled query through onValueChange when it opens', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Palette rootProps={{ value: 'go', onValueChange }} />)
      await user.click(trigger())
      await waitFor(() => {
        expect(queryDialog()).not.toBe(null)
      })
      expect(onValueChange).toHaveBeenCalledWith('', expect.objectContaining({ reason: 'none' }))
    })
  })

  describe('prop: handle (row 31)', () => {
    it('opens and closes the palette imperatively', async () => {
      const handle = Spotlight.createHandle()
      await render(<Palette handle={handle} />)
      expect(handle).toBeInstanceOf(Spotlight.Handle)
      await act(async () => {
        handle.open(null)
      })
      await waitFor(() => {
        expect(queryDialog()).not.toBe(null)
      })
      expect(handle.isOpen).toBe(true)
      await act(async () => {
        handle.close()
      })
      await waitFor(() => {
        expect(queryDialog()).toBe(null)
      })
    })
  })

  describe('development warnings (rows 10 and 20)', () => {
    it('warns once for a Popup with no name', async () => {
      const warnings = collectWarnings()
      await openPalette({ title: false })
      await waitFor(() => {
        expect(
          warnings.filter((text) => /Spotlight popup .*no accessible name/.test(text)),
        ).toHaveLength(1)
      })
    })

    it('warns for a Popup with no Close', async () => {
      const warnings = collectWarnings()
      await openPalette({ close: false })
      await waitFor(() => {
        expect(warnings.some((text) => text.includes('<Spotlight.Close>'))).toBe(true)
      })
    })

    it('warns for an Empty or a Status inside the List', async () => {
      const warnings = collectWarnings()
      await openPalette({ regionsInList: true })
      await waitFor(() => {
        expect(warnings.some((text) => text.includes('inside <Spotlight.List>'))).toBe(true)
      })
    })

    it('warns nothing for the full markup', async () => {
      const warnings = collectWarnings()
      await openPalette()
      await act(async () => {
        await Promise.resolve()
      })
      expect(warnings.filter((text) => text.includes('Spotlight'))).toEqual([])
    })
  })

  describe('outside a Root', () => {
    it('throws naming Spotlight for a Trigger with no handle', async () => {
      await expect(render(<Spotlight.Trigger>Open</Spotlight.Trigger>)).rejects.toThrow(
        'Base UI: <Spotlight.Trigger> must be used within <Spotlight.Root> or provided with a handle.',
      )
    })

    it.each([
      { name: 'Portal', part: () => <Spotlight.Portal /> },
      { name: 'Backdrop', part: () => <Spotlight.Backdrop /> },
      { name: 'Viewport', part: () => <Spotlight.Viewport /> },
      { name: 'Popup', part: () => <Spotlight.Popup /> },
      { name: 'Title', part: () => <Spotlight.Title>Title</Spotlight.Title> },
      { name: 'Description', part: () => <Spotlight.Description>Text</Spotlight.Description> },
      { name: 'Close', part: () => <Spotlight.Close>Close</Spotlight.Close> },
      { name: 'Input', part: () => <Spotlight.Input /> },
      { name: 'List', part: () => <Spotlight.List /> },
      { name: 'Group', part: () => <Spotlight.Group /> },
      { name: 'GroupLabel', part: () => <Spotlight.GroupLabel>Label</Spotlight.GroupLabel> },
      {
        name: 'Collection',
        part: () => <Spotlight.Collection>{(item: string) => item}</Spotlight.Collection>,
      },
      { name: 'Item', part: () => <Spotlight.Item value="a">A</Spotlight.Item> },
      { name: 'Empty', part: () => <Spotlight.Empty>None</Spotlight.Empty> },
      { name: 'Status', part: () => <Spotlight.Status>Results</Spotlight.Status> },
    ])('throws naming Spotlight for the $name', async ({ part }) => {
      await expect(render(part())).rejects.toThrow(
        'Base UI: SpotlightRootContext is missing. ' +
          'Spotlight parts must be placed within <Spotlight.Root>.',
      )
    })
  })

  describe('server rendering', () => {
    it('renders the Trigger and no dialog while closed', async () => {
      const { container } = await renderToString(<Palette rootProps={{ hotkey: 'Mod+K' }} />)
      expect(container.querySelector('[data-testid="trigger"]')).not.toBe(null)
      expect(container.querySelector('[role="dialog"]')).toBe(null)
    })
  })
})
