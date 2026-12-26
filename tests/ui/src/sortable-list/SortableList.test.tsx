import * as React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRenderer, isJSDOM, resetBrowserPointer } from '#test-utils'
import { act, fireEvent, screen } from '@mui/internal-test-utils'
import {
  APPLES,
  AllButtons,
  BANANAS,
  Basic,
  CHERRIES,
  COLUMN_PITCH,
  Controlled,
  DATES,
  DEFAULT_LABELS,
  Disabled,
  DisabledItem,
  ELDERBERRIES,
  Empty,
  Ends,
  FIGS,
  FRUITS,
  GAP,
  Grid,
  Horizontal,
  ITEM_SIZE,
  InDialog,
  InForm,
  ItemActivator,
  Locked,
  MOUSE,
  Nested,
  Objects,
  PITCH,
  Page,
  ReadOnly,
  Rtl,
  Scroll,
  Switchable,
  TOUCH,
  Toggled,
  Two,
  VARIABLE_HEIGHTS,
  Variable,
  afterTasks,
  announced,
  byTestId,
  canceled,
  centreOf,
  control,
  createEntriesSpy,
  details,
  dropped,
  entries,
  fieldLabel,
  focus,
  form,
  handle,
  hiddenValues,
  instructionsOf,
  item,
  itemsOf,
  dispatchKey,
  list,
  move,
  moved,
  observeOrder,
  order,
  outsideForm,
  perform,
  pick,
  pickedUp,
  ported,
  press,
  pressKey,
  pressed,
  queryItem,
  realWait,
  reasons,
  remote,
  recordCaptureKeydown,
  resetForm,
  root,
  setValueByApp,
  settle,
  shift,
  shiftedNames,
  statusRegion,
  step,
  stubPointerCapture,
  text,
  tick,
  touchMove,
  until,
  useFixtureStyles,
  useWarningClock,
  values,
} from './fixtures'

const ALT = { altKey: true }
const DROPPED_BANANAS_AT_4 = [APPLES, CHERRIES, DATES, BANANAS, ELDERBERRIES]
const BANANAS_DOWN = [APPLES, CHERRIES, BANANAS, DATES, ELDERBERRIES]
const SWAPPED = [APPLES, BANANAS, DATES, CHERRIES, ELDERBERRIES]
const BANANAS_UP = [BANANAS, APPLES, CHERRIES, DATES, ELDERBERRIES]

const ITEM_NOT_IN_VALUE = /^(?=[^]*SortableList\.Item)(?=[^]*not in the Root's value)/
const EQUAL_ITEMS = /^(?=[^]*SortableList value holds two equal items)(?=[^]*indices 0 and 2)/
const OUT_OF_ORDER =
  /^(?=[^]*SortableList\.Item elements are rendered in an order)(?=[^]*differs from the value)/
const NO_CONTROL =
  /^(?=[^]*SortableList\.Item has neither a SortableList\.Handle)(?=[^]*SortableList\.MoveButton)/
const HANDLE_OUTSIDE = /^(?=[^]*SortableList\.Handle must be inside SortableList\.Item)/
const MOVE_OUTSIDE = /^(?=[^]*SortableList\.MoveButton must be inside SortableList\.Item)/
const HANDLE_TEXT =
  /^(?=[^]*SortableList\.Handle has visible text)(?=[^]*labels\.handle)(?=[^]*2\.5\.3)/

const preventDefault = (event: Event) => event.preventDefault()
const place = (name: string) => order().indexOf(name)
const selectStartOnApples = () =>
  text(APPLES).dispatchEvent(new Event('selectstart', { bubbles: true, cancelable: true }))

async function flushWarnings() {
  await tick(50)
}

async function altKey(key: string, init: Record<string, any> = {}) {
  return pressKey(key, { altKey: true, ...init })
}

async function grabAndStep(name: string, keys: string[]) {
  await pick(name)
  for (const key of keys) {
    await pressKey(key)
  }
}

function expectNotGrabbed() {
  for (const name of FRUITS) {
    expect(handle(name)).toHaveAttribute('aria-pressed', 'false')
  }
  expect(root()).not.toHaveAttribute('data-sorting')
  expect(list()).not.toHaveAttribute('data-sorting')
}

describe.skipIf(!ported)('<SortableList />', () => {
  const { render, renderToString } = createRenderer()
  const cleanups: Array<() => void> = []
  useFixtureStyles()

  beforeEach(async () => {
    await resetBrowserPointer()
  })

  afterEach(() => {
    vi.useRealTimers()
    while (cleanups.length > 0) {
      cleanups.pop()!()
    }
  })

  describe('markup', () => {
    it('renders the List as an ol with role="list" named "Priorities" by the Field label, with no aria-orientation', async () => {
      await render(<Basic />)

      expect(list().tagName).toBe('OL')
      expect(list()).toHaveAttribute('role', 'list')
      expect(list().getAttribute('aria-labelledby')).toContain(fieldLabel().id)
      expect(fieldLabel().id).not.toBe('')
      expect(screen.getByRole('list', { name: 'Priorities' })).toBe(list())
      expect(list()).not.toHaveAttribute('aria-orientation')
    })

    it('keeps the explicit list role and the name when the List is rendered as a div', async () => {
      await render(<Basic listProps={{ render: <div /> }} />)

      expect(list().tagName).toBe('DIV')
      expect(screen.getByRole('list', { name: 'Priorities' })).toBe(list())
    })

    it('names the List by the app’s aria-label when there is no Field', async () => {
      await render(<Basic naming="none" listProps={{ 'aria-label': 'Shopping list' }} />)

      expect(screen.getByRole('list', { name: 'Shopping list' })).toBe(list())
    })

    it('renders the Root as a div without a role, with data-orientation on the Root and the List', async () => {
      await render(<Basic />)

      expect(root().tagName).toBe('DIV')
      expect(root()).not.toHaveAttribute('role')
      expect(root()).toHaveAttribute('data-orientation', 'vertical')
      expect(list()).toHaveAttribute('data-orientation', 'vertical')
    })

    it.each(['horizontal', 'grid'] as const)(
      'writes data-orientation="%s" on the Root and the List',
      async (orientation) => {
        await render(<Basic orientation={orientation} />)

        expect(root()).toHaveAttribute('data-orientation', orientation)
        expect(list()).toHaveAttribute('data-orientation', orientation)
        expect(list()).not.toHaveAttribute('aria-orientation')
      },
    )

    it('renders one li with role="listitem" per value entry, with data-index, no tabindex and no position attributes', async () => {
      await render(<Basic />)

      const items = itemsOf()
      expect(items.map((element) => element.getAttribute('data-name'))).toEqual(FRUITS)
      expect(screen.getAllByRole('listitem')).toHaveLength(5)
      items.forEach((element, index) => {
        expect(element.tagName).toBe('LI')
        expect(element).toHaveAttribute('role', 'listitem')
        expect(element).toHaveAttribute('data-index', String(index))
        expect(element).not.toHaveAttribute('tabindex')
        expect(element).not.toHaveAttribute('aria-disabled')
        expect(element).not.toHaveAttribute('aria-posinset')
        expect(element).not.toHaveAttribute('aria-setsize')
        expect(element).not.toHaveAttribute('data-disabled')
      })
    })

    it('calls the List’s children function with the item and its index, in order', async () => {
      await render(<Basic />)

      expect(itemsOf().map((element) => element.getAttribute('data-child-index'))).toEqual([
        '0',
        '1',
        '2',
        '3',
        '4',
      ])
    })

    it('renders each Handle as a button of type "button" named "Reorder {name}", unpressed, with its shortcuts and touch-action none', async () => {
      await render(<Basic />)

      for (const name of FRUITS) {
        const element = handle(name)
        expect(element.tagName).toBe('BUTTON')
        expect(element).toHaveAttribute('type', 'button')
        expect(element).toHaveAttribute('aria-label', `Reorder ${name}`)
        expect(element).toHaveAttribute('aria-pressed', 'false')
        expect(element).toHaveAttribute('aria-keyshortcuts', 'Alt+ArrowUp Alt+ArrowDown')
        expect(element.style.touchAction).toBe('none')
        expect(element.getAttribute('aria-disabled')).not.toBe('true')
        expect(element).not.toHaveAttribute('disabled')
        expect(screen.getByRole('button', { name: `Reorder ${name}` })).toBe(element)
      }
    })

    it('makes every Handle a tab stop, with no roving focus', async () => {
      await render(<Basic />)

      for (const name of FRUITS) {
        expect(handle(name).tabIndex).toBe(0)
      }
    })

    it('draws nothing draggable: no native drag on any part', async () => {
      await render(<Basic />)

      expect(root().querySelectorAll('[draggable="true"]')).toHaveLength(0)
    })

    it('describes every Handle by one hidden element in the Root that holds the instructions', async () => {
      await render(<Basic />)

      const [instructions] = instructionsOf(handle(APPLES))
      expect(instructions).toBeDefined()
      expect(instructions.tagName).toBe('SPAN')
      expect(instructions).toHaveAttribute('hidden')
      expect(instructions.textContent).toBe(DEFAULT_LABELS.instructions)
      expect(root().contains(instructions)).toBe(true)
      expect(list().contains(instructions)).toBe(false)
      for (const name of FRUITS) {
        expect(instructionsOf(handle(name))[0]).toBe(instructions)
      }
    })

    it('merges the app’s aria-describedby with the instructions', async () => {
      await render(
        <Basic handleProps={(name) => (name === APPLES ? { 'aria-describedby': 'extra' } : {})} />,
      )

      const tokens = (handle(APPLES).getAttribute('aria-describedby') ?? '').split(/\s+/)
      expect(tokens).toContain('extra')
      expect(tokens).toContain(instructionsOf(handle(BANANAS))[0].id)
      expect(tokens).toHaveLength(2)
    })

    it('renders no instructions element and no reference for an empty labels.instructions', async () => {
      await render(<Basic rootProps={{ labels: { instructions: '' } }} />)

      for (const name of FRUITS) {
        expect(handle(name)).not.toHaveAttribute('aria-describedby')
      }
      expect(root().querySelectorAll('[hidden]')).toHaveLength(0)
    })

    it('replaces the Handle’s name by the app’s aria-label and aria-labelledby', async () => {
      await render(
        <Basic
          handleProps={(name) =>
            name === APPLES
              ? { 'aria-label': 'Grab the apples' }
              : name === BANANAS
                ? { 'aria-labelledby': `text-${name}` }
                : {}
          }
        />,
      )

      expect(handle(APPLES)).toHaveAttribute('aria-label', 'Grab the apples')
      expect(handle(BANANAS)).not.toHaveAttribute('aria-label')
      expect(handle(BANANAS)).toHaveAttribute('aria-labelledby', `text-${BANANAS}`)
      expect(handle(CHERRIES)).toHaveAttribute('aria-label', `Reorder ${CHERRIES}`)
    })

    it('renders the MoveButtons as buttons of type "button" named by their direction, aria-disabled and still focusable at an end', async () => {
      await render(<Basic />)

      for (const name of FRUITS) {
        for (const [to, label] of [
          ['previous', 'up'],
          ['next', 'down'],
        ]) {
          const element = move(name, to)
          expect(element.tagName).toBe('BUTTON')
          expect(element).toHaveAttribute('type', 'button')
          expect(element).toHaveAttribute('data-to', to)
          expect(element).toHaveAttribute('aria-label', `Move ${name} ${label}`)
          expect(element).not.toHaveAttribute('disabled')
        }
      }
      expect(move(APPLES, 'previous')).toHaveAttribute('aria-disabled', 'true')
      expect(move(APPLES, 'previous')).toHaveAttribute('data-disabled')
      expect(move(ELDERBERRIES, 'next')).toHaveAttribute('aria-disabled', 'true')
      expect(move(ELDERBERRIES, 'next')).toHaveAttribute('data-disabled')
      expect(move(APPLES, 'next').getAttribute('aria-disabled')).not.toBe('true')
      expect(move(APPLES, 'next')).not.toHaveAttribute('data-disabled')
      expect(move(BANANAS, 'previous').getAttribute('aria-disabled')).not.toBe('true')
      expect(move(ELDERBERRIES, 'previous').getAttribute('aria-disabled')).not.toBe('true')
    })

    it('names the MoveButtons “left” and “right” in a horizontal list and a grid', async () => {
      const first = await render(<Horizontal />)
      expect(move(BANANAS, 'previous')).toHaveAttribute('aria-label', `Move ${BANANAS} left`)
      expect(move(BANANAS, 'next')).toHaveAttribute('aria-label', `Move ${BANANAS} right`)
      first.unmount()

      await render(<Grid />)
      expect(move(BANANAS, 'previous')).toHaveAttribute('aria-label', `Move ${BANANAS} left`)
      expect(move(BANANAS, 'next')).toHaveAttribute('aria-label', `Move ${BANANAS} right`)
    })

    it('swaps the MoveButtons’ left and right names under a rtl DirectionProvider', async () => {
      await render(<Rtl />)

      expect(move(BANANAS, 'previous')).toHaveAttribute('aria-label', `Move ${BANANAS} right`)
      expect(move(BANANAS, 'next')).toHaveAttribute('aria-label', `Move ${BANANAS} left`)
    })

    it('names the first and last MoveButtons “to start” and “to end”, disabled where they do not apply', async () => {
      await render(<Ends />)

      expect(move(DATES, 'first')).toHaveAttribute('aria-label', `Move ${DATES} to start`)
      expect(move(DATES, 'last')).toHaveAttribute('aria-label', `Move ${DATES} to end`)
      expect(move(DATES, 'first').getAttribute('aria-disabled')).not.toBe('true')
      expect(move(APPLES, 'first')).toHaveAttribute('aria-disabled', 'true')
      expect(move(ELDERBERRIES, 'last')).toHaveAttribute('aria-disabled', 'true')
      expect(move(APPLES, 'last').getAttribute('aria-disabled')).not.toBe('true')
    })

    it('replaces a MoveButton’s name by the app’s aria-label', async () => {
      await render(
        <Basic
          moveProps={(name, to) =>
            name === BANANAS && to === 'next' ? { 'aria-label': 'Later' } : {}
          }
        />,
      )

      expect(move(BANANAS, 'next')).toHaveAttribute('aria-label', 'Later')
      expect(move(BANANAS, 'previous')).toHaveAttribute('aria-label', `Move ${BANANAS} up`)
    })

    it('renders the status region as the Root’s polite, atomic role="status", empty, before the hidden inputs', async () => {
      await render(<Basic />)

      const region = statusRegion()
      expect(region).toHaveAttribute('role', 'status')
      expect(region).toHaveAttribute('aria-live', 'polite')
      expect(region).toHaveAttribute('aria-atomic', 'true')
      expect(region.textContent).toBe('')
      expect(region.parentElement).toBe(root())
      let sibling = region.nextElementSibling
      while (sibling) {
        expect(sibling.tagName).toBe('INPUT')
        sibling = sibling.nextElementSibling
      }
    })

    it('writes no preview variable and no data-sorting at rest', async () => {
      await render(<Basic />)

      expect(shiftedNames()).toEqual([])
      expect(root()).not.toHaveAttribute('data-sorting')
      expect(list()).not.toHaveAttribute('data-sorting')
      for (const name of FRUITS) {
        expect(item(name)).not.toHaveAttribute('data-dragging')
        expect(item(name)).not.toHaveAttribute('data-grabbed')
        expect(handle(name)).not.toHaveAttribute('data-grabbed')
        expect(handle(name)).not.toHaveAttribute('data-dragging')
      }
    })

    it('marks an empty value with data-empty on the Root and the List, with no Item and no hidden input', async () => {
      await render(<Empty />)

      expect(root()).toHaveAttribute('data-empty')
      expect(list()).toHaveAttribute('data-empty')
      expect(itemsOf()).toHaveLength(0)
      expect(hiddenValues()).toEqual([])
      expect(root().querySelectorAll('input[type="hidden"]')).toHaveLength(0)
    })

    it('does not mark a filled value empty', async () => {
      await render(<Basic />)

      expect(root()).not.toHaveAttribute('data-empty')
      expect(list()).not.toHaveAttribute('data-empty')
    })

    it('renders the deprecated and avoided ARIA nowhere', async () => {
      await render(<Basic />)

      for (const selector of [
        '[aria-grabbed]',
        '[aria-dropeffect]',
        '[aria-roledescription]',
        '[role="application"]',
      ]) {
        expect(root().querySelectorAll(selector)).toHaveLength(0)
      }
    })

    it('fills labels.handle with {name}, {position} and {count}', async () => {
      await render(<Basic rootProps={{ labels: { handle: 'Grab {name} ({position}/{count})' } }} />)

      expect(handle(APPLES)).toHaveAttribute('aria-label', 'Grab Apples (1/5)')
      expect(handle(ELDERBERRIES)).toHaveAttribute('aria-label', 'Grab Elderberries (5/5)')
    })

    it('ignores an undefined entry of labels and keeps its English default', async () => {
      await render(<Basic rootProps={{ labels: { handle: undefined, moveUp: 'Raise {name}' } }} />)

      expect(handle(APPLES)).toHaveAttribute('aria-label', 'Reorder Apples')
      expect(move(BANANAS, 'previous')).toHaveAttribute('aria-label', 'Raise Bananas')
      expect(move(BANANAS, 'next')).toHaveAttribute('aria-label', 'Move Bananas down')
    })

    it('passes the Root’s state to className and style functions of every part', async () => {
      await render(
        <Basic
          rootProps={{
            className: (state: any) => `root-${state.orientation}-${state.sorting}-${state.empty}`,
          }}
          listProps={{ className: () => 'sl-list' }}
          itemProps={(name) => ({
            className: (state: any) =>
              `sl-item index-${state.index} grabbed-${state.grabbed} dragging-${state.dragging}-${name}`,
            style: (state: any) => ({ opacity: state.grabbed ? 0.5 : 1 }),
          })}
          handleProps={() => ({
            className: (state: any) => `sl-handle handle-${state.grabbed}-${state.disabled}`,
          })}
          moveProps={(_name, to) => ({
            className: (state: any) => `sl-move to-${state.to}-${state.disabled}-${to}`,
          })}
        />,
      )

      expect(root()).toHaveClass('root-vertical-false-false')
      expect(item(BANANAS)).toHaveClass('index-1', 'grabbed-false', 'dragging-false-Bananas')
      expect(item(BANANAS).style.opacity).toBe('1')
      expect(handle(BANANAS)).toHaveClass('handle-false-false')
      expect(move(APPLES, 'previous')).toHaveClass('to-previous-true-previous')

      await pick(BANANAS)

      expect(root()).toHaveClass('root-vertical-true-false')
      expect(item(BANANAS)).toHaveClass('grabbed-true', 'dragging-true-Bananas')
      expect(item(BANANAS).style.opacity).toBe('0.5')
      expect(handle(BANANAS)).toHaveClass('handle-true-false')
    })

    it('renders the Handle and the MoveButton as other elements with nativeButton false and keeps them buttons', async () => {
      await render(
        <Basic
          handleProps={() => ({ render: <div />, nativeButton: false })}
          moveProps={() => ({ render: <span />, nativeButton: false })}
        />,
      )

      expect(handle(BANANAS).tagName).toBe('DIV')
      expect(handle(BANANAS)).toHaveAttribute('role', 'button')
      expect(handle(BANANAS)).toHaveAttribute('aria-pressed', 'false')
      expect(move(BANANAS, 'next').tagName).toBe('SPAN')
      expect(move(BANANAS, 'next')).toHaveAttribute('role', 'button')
    })
  })

  describe('grab', () => {
    it.each([
      { name: 'Enter', key: 'Enter' },
      { name: 'Space', key: ' ' },
    ])(
      'picks up on $name: pressed, data-grabbed, data-sorting and the announcement, prevented',
      async ({ key }) => {
        await render(<Basic />)
        await focus(handle(BANANAS))
        expectNotGrabbed()
        expect(announced()).toBe('')

        const notPrevented = await pressKey(key)

        expect(notPrevented).toBe(false)
        expect(handle(BANANAS)).toHaveAttribute('aria-pressed', 'true')
        expect(item(BANANAS)).toHaveAttribute('data-grabbed')
        expect(handle(BANANAS)).toHaveAttribute('data-grabbed')
        expect(item(BANANAS)).toHaveAttribute('data-dragging')
        expect(handle(BANANAS)).toHaveAttribute('data-dragging')
        expect(root()).toHaveAttribute('data-sorting')
        expect(list()).toHaveAttribute('data-sorting')
        expect(announced()).toBe(pickedUp(BANANAS, 2))
        expect(handle(APPLES)).toHaveAttribute('aria-pressed', 'false')
        expect(item(APPLES)).not.toHaveAttribute('data-grabbed')
        expect(document.activeElement).toBe(handle(BANANAS))
      },
    )

    it.each([
      { name: 'Ctrl', init: { ctrlKey: true } },
      { name: 'Alt', init: { altKey: true } },
      { name: 'Meta', init: { metaKey: true } },
      { name: 'Shift', init: { shiftKey: true } },
    ])('does not pick up on Enter with $name', async ({ init }) => {
      await render(<Basic />)
      await focus(handle(BANANAS))

      const notPrevented = await pressKey('Enter', init)

      expect(notPrevented).toBe(true)
      expectNotGrabbed()
      expect(announced()).toBe('')
    })

    it('does not handle other keys on a Handle', async () => {
      await render(<Basic />)
      await focus(handle(BANANAS))

      for (const key of ['a', 'ArrowDown', 'ArrowUp', 'Home', 'End', 'Escape']) {
        expect(await pressKey(key)).toBe(true)
      }

      expectNotGrabbed()
      expect(order()).toEqual(FRUITS)
    })

    it('handles no key on an Item or the List', async () => {
      await render(<Basic />)

      for (const target of [item(BANANAS), list()]) {
        for (const key of ['Enter', ' ', 'ArrowDown']) {
          expect(dispatchKey(target, key)).toBe(true)
          expect(dispatchKey(target, key, { altKey: true })).toBe(true)
        }
      }

      expectNotGrabbed()
      expect(order()).toEqual(FRUITS)
    })

    it('moves the preview with the arrow keys and commits once at the drop: from, to, item and reason keyboard', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ onValueChange }} />)
      await pick(BANANAS)

      expect(await pressKey('ArrowDown')).toBe(false)
      expect(await pressKey('ArrowDown')).toBe(false)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(order()).toEqual(FRUITS)

      expect(await pressKey('Enter')).toBe(false)
      await settle()

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(values(onValueChange)).toEqual([DROPPED_BANANAS_AT_4])
      expect(reasons(onValueChange)).toEqual(['keyboard'])
      expect(details(onValueChange)).toMatchObject({
        reason: 'keyboard',
        item: BANANAS,
        from: 1,
        to: 3,
        isCanceled: false,
      })
      expect(details(onValueChange).event.type).toBe('keydown')
      expect(typeof details(onValueChange).cancel).toBe('function')
      expect(order()).toEqual(DROPPED_BANANAS_AT_4)
      expect(announced()).toBe(dropped(BANANAS, 4))
      expect(document.activeElement).toBe(handle(BANANAS))
      expectNotGrabbed()
    })

    it('drops on Space as on Enter', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ onValueChange }} />)
      await pick(CHERRIES)
      await pressKey('ArrowUp')

      await pressKey(' ')
      await settle()

      expect(values(onValueChange)).toEqual([[APPLES, CHERRIES, BANANAS, DATES, ELDERBERRIES]])
      expect(details(onValueChange)).toMatchObject({ item: CHERRIES, from: 2, to: 1 })
    })

    it('leaves the DOM order alone while grabbed and follows the value after the drop', async () => {
      await render(<Basic />)
      await pick(BANANAS)
      await pressKey('ArrowDown')
      await pressKey('ArrowDown')
      await settle()
      expect(order()).toEqual(FRUITS)
      expect(hiddenValues()).toEqual(FRUITS)

      await pressKey('Enter')
      await settle()

      expect(order()).toEqual(DROPPED_BANANAS_AT_4)
      expect(hiddenValues()).toEqual(DROPPED_BANANAS_AT_4)
      expect(itemsOf().map((element) => element.getAttribute('data-index'))).toEqual([
        '0',
        '1',
        '2',
        '3',
        '4',
      ])
    })

    it('restores on Escape after two steps: nothing committed, “Move canceled”, prevented', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ onValueChange }} />)
      await grabAndStep(BANANAS, ['ArrowDown', 'ArrowDown'])

      const notPrevented = await pressKey('Escape')
      await settle()

      expect(notPrevented).toBe(false)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(order()).toEqual(FRUITS)
      expect(announced()).toBe(canceled(BANANAS, 2))
      expectNotGrabbed()
      expect(document.activeElement).toBe(handle(BANANAS))
    })

    it('stops the propagation of Escape while grabbed, and lets it through with nothing grabbed', async () => {
      const reached = vi.fn()
      document.addEventListener('keydown', reached)
      cleanups.push(() => document.removeEventListener('keydown', reached))
      await render(<Basic />)
      await focus(handle(BANANAS))

      await pressKey('Escape')
      expect(reached).toHaveBeenCalledTimes(1)
      reached.mockClear()

      await pressKey('Enter')
      reached.mockClear()
      await pressKey('Escape')
      expect(reached).not.toHaveBeenCalled()
      expect(handle(BANANAS)).toHaveAttribute('aria-pressed', 'false')
    })

    it('stops the propagation of Escape, so a surrounding Dialog stays open', async () => {
      await render(<InDialog />)
      await settle()
      await pick(BANANAS)

      await pressKey('Escape')
      await settle()

      expect(screen.getByTestId('dialog-popup')).toBeInTheDocument()
      expect(handle(BANANAS)).toHaveAttribute('aria-pressed', 'false')
    })

    it('lets Escape reach a surrounding Dialog with nothing grabbed', async () => {
      await render(<InDialog />)
      await settle()
      await focus(handle(BANANAS))

      await pressKey('Escape')

      await vi.waitFor(() => {
        expect(screen.queryByTestId('dialog-popup')).toBe(null)
      })
    })

    it('cancels when the grabbed Handle loses focus', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ onValueChange }} />)
      await grabAndStep(BANANAS, ['ArrowDown'])

      await focus(byTestId('after'))
      await settle()

      expectNotGrabbed()
      expect(order()).toEqual(FRUITS)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(announced()).toBe(canceled(BANANAS, 2))
    })

    it('cancels on Tab from the grabbed Handle, which keeps its default', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onValueChange }} />)
      await pick(BANANAS)

      await user.tab()

      expectNotGrabbed()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(document.activeElement).not.toBe(handle(BANANAS))
    })

    it.each([
      { key: 'Home', expected: [BANANAS, APPLES, CHERRIES, DATES, ELDERBERRIES], to: 0 },
      { key: 'End', expected: [APPLES, CHERRIES, DATES, ELDERBERRIES, BANANAS], to: 4 },
    ])('goes to the $key place and drops there', async ({ key, expected, to }) => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ onValueChange }} />)
      await pick(BANANAS)

      expect(await pressKey(key)).toBe(false)
      expect(onValueChange).not.toHaveBeenCalled()
      await pressKey('Enter')
      await settle()

      expect(values(onValueChange)).toEqual([expected])
      expect(details(onValueChange)).toMatchObject({ from: 1, to })
    })

    it('does nothing and announces nothing for Down at the last place', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ onValueChange }} />)
      await pick(ELDERBERRIES)

      expect(await pressKey('ArrowDown')).toBe(false)
      await settle()
      expect(announced()).toBe(pickedUp(ELDERBERRIES, 5))
      await pressKey('Enter')
      await settle()

      expect(onValueChange).not.toHaveBeenCalled()
      expect(order()).toEqual(FRUITS)
    })

    it('does nothing for Up at the first place', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ onValueChange }} />)
      await pick(APPLES)

      await pressKey('ArrowUp')
      await pressKey('Enter')
      await settle()

      expect(onValueChange).not.toHaveBeenCalled()
      expect(announced()).toBe(dropped(APPLES, 1))
    })

    it.each([{ key: 'ArrowLeft' }, { key: 'ArrowRight' }])(
      'does not handle $key in a vertical list while grabbed',
      async ({ key }) => {
        const onValueChange = vi.fn()
        await render(<Basic rootProps={{ onValueChange }} />)
        await pick(BANANAS)

        expect(await pressKey(key)).toBe(true)
        await pressKey('Enter')
        await settle()

        expect(onValueChange).not.toHaveBeenCalled()
        expect(announced()).toBe(dropped(BANANAS, 2))
      },
    )

    it.each([{ key: 'ArrowUp' }, { key: 'ArrowDown' }])(
      'does not handle $key in a horizontal list while grabbed',
      async ({ key }) => {
        const onValueChange = vi.fn()
        await render(<Horizontal rootProps={{ onValueChange }} />)
        await pick(BANANAS)

        expect(await pressKey(key)).toBe(true)
        await pressKey('Enter')
        await settle()

        expect(onValueChange).not.toHaveBeenCalled()
      },
    )

    it.each([
      { key: 'ArrowRight', expected: BANANAS_DOWN, to: 2 },
      { key: 'ArrowLeft', expected: BANANAS_UP, to: 0 },
    ])('moves by $key in a horizontal list', async ({ key, expected, to }) => {
      const onValueChange = vi.fn()
      await render(<Horizontal rootProps={{ onValueChange }} />)
      await pick(BANANAS)

      expect(await pressKey(key)).toBe(false)
      await pressKey('Enter')
      await settle()

      expect(values(onValueChange)).toEqual([expected])
      expect(details(onValueChange)).toMatchObject({ from: 1, to })
    })

    it.each([
      { key: 'ArrowRight', expected: BANANAS_DOWN, to: 2 },
      { key: 'ArrowLeft', expected: BANANAS_UP, to: 0 },
    ])('moves a grid Item one place with $key', async ({ key, expected, to }) => {
      const onValueChange = vi.fn()
      await render(<Grid defaultValue={FRUITS} rootProps={{ onValueChange }} />)
      await pick(BANANAS)

      expect(await pressKey(key)).toBe(false)
      await pressKey('Enter')
      await settle()

      expect(values(onValueChange)).toEqual([expected])
      expect(details(onValueChange)).toMatchObject({ from: 1, to })
    })

    it.each([
      { key: 'ArrowLeft', expected: BANANAS_DOWN, to: 2 },
      { key: 'ArrowRight', expected: BANANAS_UP, to: 0 },
    ])(
      'swaps Left and Right in a rtl list: $key goes to place $to',
      async ({ key, expected, to }) => {
        const onValueChange = vi.fn()
        await render(<Rtl rootProps={{ onValueChange }} />)
        await pick(BANANAS)

        await pressKey(key)
        await pressKey('Enter')
        await settle()

        expect(values(onValueChange)).toEqual([expected])
        expect(details(onValueChange)).toMatchObject({ from: 1, to })
      },
    )

    it.each([
      { name: 'Ctrl', init: { ctrlKey: true } },
      { name: 'Alt', init: { altKey: true } },
      { name: 'Meta', init: { metaKey: true } },
      { name: 'Shift', init: { shiftKey: true } },
    ])('does not handle ArrowDown, Home or End with $name while grabbed', async ({ init }) => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ onValueChange }} />)
      await pick(BANANAS)

      for (const key of ['ArrowDown', 'ArrowUp', 'Home', 'End']) {
        expect(await pressKey(key, init)).toBe(true)
      }
      await settle()
      expect(announced()).toBe(pickedUp(BANANAS, 2))
      await pressKey('Enter')
      await settle()

      expect(onValueChange).not.toHaveBeenCalled()
      expect(announced()).toBe(dropped(BANANAS, 2))
    })

    it('drops without a move: announces “dropped”, calls nothing and ends the grab', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ onValueChange }} />)
      await pick(BANANAS)

      expect(await pressKey('Enter')).toBe(false)
      await settle()

      expect(onValueChange).not.toHaveBeenCalled()
      expect(announced()).toBe(dropped(BANANAS, 2))
      expectNotGrabbed()
    })

    it('drops where it started after a step and its undo, announcing “dropped” and calling nothing', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ onValueChange }} />)
      await grabAndStep(BANANAS, ['ArrowDown', 'ArrowUp'])

      await pressKey('Enter')
      await settle()

      expect(onValueChange).not.toHaveBeenCalled()
      expect(announced()).toBe(dropped(BANANAS, 2))
    })

    it('ends the grab on Enter again and can pick the same Handle up a second time', async () => {
      await render(<Basic />)
      await pick(BANANAS)
      await pressKey('Enter')
      expect(pressed(BANANAS)).toBe('false')

      await pressKey('Enter')

      expect(pressed(BANANAS)).toBe('true')
      expect(announced()).toBe(pickedUp(BANANAS, 2))
    })
  })

  describe('steps announced', () => {
    useWarningClock()

    it('announces three Downs within 300 ms once, for the last place, 300 ms after the last', async () => {
      await render(<Basic />)
      await pick(BANANAS)

      await pressKey('ArrowDown')
      await tick(100)
      await pressKey('ArrowDown')
      await tick(100)
      await pressKey('ArrowDown')
      await tick(299)
      expect(announced()).toBe(pickedUp(BANANAS, 2))

      await tick(1)
      expect(announced()).toBe(step(BANANAS, 5))
    })

    it('restarts the wait on each newer step', async () => {
      await render(<Basic />)
      await pick(BANANAS)

      await pressKey('ArrowDown')
      await tick(200)
      await pressKey('ArrowDown')
      await tick(200)
      expect(announced()).toBe(pickedUp(BANANAS, 2))

      await tick(100)
      expect(announced()).toBe(step(BANANAS, 4))
    })

    it('announces nothing for a step that changes nothing', async () => {
      await render(<Basic />)
      await pick(APPLES)

      await pressKey('ArrowUp')
      await tick(1000)

      expect(announced()).toBe(pickedUp(APPLES, 1))
    })

    it('writes the drop at once and never the pending step', async () => {
      await render(<Basic />)
      await pick(BANANAS)
      await pressKey('ArrowDown')
      await tick(100)

      await pressKey('Enter')
      expect(announced()).toBe(dropped(BANANAS, 3))
      await tick(1000)

      expect(announced()).toBe(dropped(BANANAS, 3))
    })

    it('writes the cancel at once and never the pending step', async () => {
      await render(<Basic />)
      await pick(BANANAS)
      await pressKey('ArrowDown')
      await tick(100)

      await pressKey('Escape')
      expect(announced()).toBe(canceled(BANANAS, 2))
      await tick(1000)

      expect(announced()).toBe(canceled(BANANAS, 2))
    })

    it('announces the Home and End places as steps', async () => {
      await render(<Basic />)
      await pick(BANANAS)

      await pressKey('End')
      await tick(300)

      expect(announced()).toBe(step(BANANAS, 5))
    })
  })

  describe('direct moves', () => {
    it('moves one place later on Alt+ArrowDown at once: reason keyboard, from, to, announced, focus on the Handle', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ onValueChange }} />)
      await focus(handle(BANANAS))

      const notPrevented = await altKey('ArrowDown')
      await settle()

      expect(notPrevented).toBe(false)
      expect(values(onValueChange)).toEqual([BANANAS_DOWN])
      expect(details(onValueChange)).toMatchObject({
        reason: 'keyboard',
        item: BANANAS,
        from: 1,
        to: 2,
      })
      expect(order()).toEqual(BANANAS_DOWN)
      expect(announced()).toBe(moved(BANANAS, 3))
      expect(document.activeElement).toBe(handle(BANANAS))
      expect(pressed(BANANAS)).toBe('false')
      expect(root()).not.toHaveAttribute('data-sorting')
    })

    it('moves one place earlier on Alt+ArrowUp', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ onValueChange }} />)
      await focus(handle(BANANAS))

      expect(await altKey('ArrowUp')).toBe(false)
      await settle()

      expect(values(onValueChange)).toEqual([BANANAS_UP])
      expect(details(onValueChange)).toMatchObject({ from: 1, to: 0 })
      expect(announced()).toBe(moved(BANANAS, 1))
    })

    it('writes the announcement in the same task as the commit', async () => {
      await render(<Basic />)
      await focus(handle(BANANAS))

      await act(async () => {
        fireEvent.keyDown(handle(BANANAS), { key: 'ArrowDown', altKey: true })
        expect(announced()).toBe(moved(BANANAS, 3))
      })
    })

    it('does nothing and announces nothing for Alt+ArrowUp at the first place and Alt+ArrowDown at the last', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ onValueChange }} />)

      await focus(handle(APPLES))
      await altKey('ArrowUp')
      await focus(handle(ELDERBERRIES))
      await altKey('ArrowDown')
      await settle()

      expect(onValueChange).not.toHaveBeenCalled()
      expect(order()).toEqual(FRUITS)
      expect(announced()).toBe('')
    })

    it.each(['vertical', 'horizontal', 'grid'] as const)(
      'moves on Alt+ArrowDown and Alt+ArrowUp in a %s list',
      async (orientation) => {
        const onValueChange = vi.fn()
        await render(<Basic orientation={orientation} rootProps={{ onValueChange }} />)
        await focus(handle(BANANAS))

        await altKey('ArrowDown')
        await settle()
        await altKey('ArrowUp')
        await settle()

        expect(values(onValueChange)).toEqual([BANANAS_DOWN, FRUITS])
        expect(reasons(onValueChange)).toEqual(['keyboard', 'keyboard'])
      },
    )

    it('keeps going: a second Alt+ArrowDown moves the same Item again', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ onValueChange }} />)
      await focus(handle(BANANAS))

      await altKey('ArrowDown')
      await settle()
      await altKey('ArrowDown')
      await settle()

      expect(values(onValueChange).at(-1)).toEqual([APPLES, CHERRIES, DATES, BANANAS, ELDERBERRIES])
      expect(details(onValueChange)).toMatchObject({ from: 2, to: 3 })
      expect(document.activeElement).toBe(handle(BANANAS))
    })

    it.each([
      { key: 'ArrowLeft', init: ALT },
      { key: 'ArrowRight', init: ALT },
      { key: 'Home', init: ALT },
      { key: 'End', init: ALT },
      { key: 'ArrowDown', init: { altKey: true, shiftKey: true } },
      { key: 'ArrowDown', init: { altKey: true, ctrlKey: true } },
      { key: 'ArrowDown', init: { altKey: true, metaKey: true } },
      { key: 'ArrowDown', init: { ctrlKey: true } },
    ])('does not handle $key with $init when not grabbed', async ({ key, init }) => {
      const onValueChange = vi.fn()
      await render(<Horizontal rootProps={{ onValueChange }} />)
      await focus(handle(BANANAS))

      expect(await pressKey(key, init)).toBe(true)
      await settle()

      expect(onValueChange).not.toHaveBeenCalled()
      expect(order()).toEqual(FRUITS)
    })

    it('does not handle Alt+ArrowDown while grabbed', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ onValueChange }} />)
      await pick(BANANAS)

      expect(await altKey('ArrowDown')).toBe(true)
      await settle()

      expect(onValueChange).not.toHaveBeenCalled()
      expect(handle(BANANAS)).toHaveAttribute('aria-pressed', 'true')
    })
  })

  describe('move buttons', () => {
    it('commits at once on a click: reason trigger-press, announced, focus on the pressed button of the moved Item', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onValueChange }} />)

      await user.click(move(BANANAS, 'next'))
      await settle()

      expect(values(onValueChange)).toEqual([BANANAS_DOWN])
      expect(details(onValueChange)).toMatchObject({
        reason: 'trigger-press',
        item: BANANAS,
        from: 1,
        to: 2,
      })
      expect(order()).toEqual(BANANAS_DOWN)
      expect(announced()).toBe(moved(BANANAS, 3))
      expect(document.activeElement).toBe(move(BANANAS, 'next'))
    })

    it('starts no grab and shows no preview', async () => {
      const { user } = await render(<Basic />)

      await user.click(move(BANANAS, 'next'))
      await settle()

      expectNotGrabbed()
      expect(shiftedNames()).toEqual([])
    })

    it.each([
      { name: 'Enter', keys: '{Enter}' },
      { name: 'Space', keys: ' ' },
    ])('moves on $name', async ({ keys }) => {
      const onValueChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onValueChange }} />)
      await focus(move(CHERRIES, 'previous'))

      await user.keyboard(keys)
      await settle()

      expect(values(onValueChange)).toEqual([[APPLES, CHERRIES, BANANAS, DATES, ELDERBERRIES]])
      expect(reasons(onValueChange)).toEqual(['trigger-press'])
    })

    it('keeps focus on the same MoveButton when the move leaves it aria-disabled', async () => {
      const { user } = await render(<Basic />)

      await user.click(move(BANANAS, 'previous'))
      await settle()

      expect(order()).toEqual(BANANAS_UP)
      expect(move(BANANAS, 'previous')).toHaveAttribute('aria-disabled', 'true')
      expect(document.activeElement).toBe(move(BANANAS, 'previous'))
    })

    it('updates the ends: the moved Item’s MoveButtons and its neighbours’ follow the new order', async () => {
      const { user } = await render(<Basic />)

      await user.click(move(BANANAS, 'previous'))
      await settle()

      expect(move(APPLES, 'previous').getAttribute('aria-disabled')).not.toBe('true')
      expect(move(BANANAS, 'previous')).toHaveAttribute('aria-disabled', 'true')
    })

    it('is focusable and calls nothing when aria-disabled', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onValueChange }} />)

      await user.click(move(APPLES, 'previous'))
      await focus(move(APPLES, 'previous'))
      expect(document.activeElement).toBe(move(APPLES, 'previous'))
      await user.keyboard('{Enter}')
      await user.keyboard(' ')
      await settle()

      expect(onValueChange).not.toHaveBeenCalled()
      expect(order()).toEqual(FRUITS)
    })

    it('moves to the first and last place with the first and last buttons', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Ends rootProps={{ onValueChange }} />)

      await user.click(move(DATES, 'first'))
      await settle()
      await user.click(move(BANANAS, 'last'))
      await settle()

      expect(values(onValueChange)).toEqual([
        [DATES, APPLES, BANANAS, CHERRIES, ELDERBERRIES],
        [DATES, APPLES, CHERRIES, ELDERBERRIES, BANANAS],
      ])
      expect(details(onValueChange, 0)).toMatchObject({ item: DATES, from: 3, to: 0 })
      expect(details(onValueChange, 1)).toMatchObject({ item: BANANAS, from: 2, to: 4 })
      expect(reasons(onValueChange)).toEqual(['trigger-press', 'trigger-press'])
    })

    it('keeps the order and the focus when onValueChange cancels', async () => {
      const onValueChange = vi.fn((_value: unknown, eventDetails: any) => eventDetails.cancel())
      const { user } = await render(<Basic rootProps={{ onValueChange }} />)

      await user.click(move(BANANAS, 'next'))
      await settle()

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(order()).toEqual(FRUITS)
      expect(document.activeElement).toBe(move(BANANAS, 'next'))
      expect(announced()).toBe('')
    })

    it('moves with all four buttons: first, previous, next and last', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<AllButtons rootProps={{ onValueChange }} />)

      await user.click(move(CHERRIES, 'first'))
      await settle()
      await user.click(move(CHERRIES, 'next'))
      await settle()

      expect(values(onValueChange)).toEqual([
        [CHERRIES, APPLES, BANANAS, DATES, ELDERBERRIES],
        [APPLES, CHERRIES, BANANAS, DATES, ELDERBERRIES],
      ])
    })
  })

  describe('click to place', () => {
    it('grabs on a click on the Handle: announced, pressed, data-sorting', async () => {
      const { user } = await render(<Basic />)

      await user.click(handle(BANANAS))

      expect(pressed(BANANAS)).toBe('true')
      expect(root()).toHaveAttribute('data-sorting')
      expect(announced()).toBe(pickedUp(BANANAS, 2))
    })

    it('grabs on the bare click event of a screen reader', async () => {
      await render(<Basic />)
      await focus(handle(BANANAS))

      await perform(() => fireEvent.click(handle(BANANAS), { detail: 0 }))

      expect(pressed(BANANAS)).toBe('true')
      expect(announced()).toBe(pickedUp(BANANAS, 2))
    })

    it('drops at the Item clicked: reason pointer, announced, focus back on the grabbed Handle', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onValueChange }} />)
      await user.click(handle(BANANAS))

      await user.click(text(DATES))
      await settle()

      expect(values(onValueChange)).toEqual([DROPPED_BANANAS_AT_4])
      expect(details(onValueChange)).toMatchObject({
        reason: 'pointer',
        item: BANANAS,
        from: 1,
        to: 3,
      })
      expect(order()).toEqual(DROPPED_BANANAS_AT_4)
      expect(announced()).toBe(dropped(BANANAS, 4))
      expect(document.activeElement).toBe(handle(BANANAS))
      expectNotGrabbed()
    })

    it.each([
      { name: 'its text', target: () => text(DATES) },
      { name: 'the Item itself', target: () => item(DATES) },
      { name: 'its Handle', target: () => handle(DATES) },
    ])('drops at an Item clicked on $name', async ({ target }) => {
      const onValueChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onValueChange }} />)
      await user.click(handle(BANANAS))

      await user.click(target())
      await settle()

      expect(values(onValueChange)).toEqual([DROPPED_BANANAS_AT_4])
    })

    it('drops in place on a second click on the grabbed Handle, announcing “dropped” and calling nothing', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onValueChange }} />)
      await user.click(handle(BANANAS))

      await user.click(handle(BANANAS))
      await settle()

      expect(onValueChange).not.toHaveBeenCalled()
      expect(announced()).toBe(dropped(BANANAS, 2))
      expectNotGrabbed()
    })

    it('cancels on a click outside the List', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onValueChange }} />)
      await user.click(handle(BANANAS))

      await user.click(byTestId('after'))
      await settle()

      expectNotGrabbed()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(announced()).toBe(canceled(BANANAS, 2))
    })

    it('cancels on a click event outside the List that moves no focus', async () => {
      await render(<Basic />)
      await pick(BANANAS)

      await perform(() => fireEvent.click(document.body))
      await settle()

      expectNotGrabbed()
      expect(announced()).toBe(canceled(BANANAS, 2))
    })

    it('does nothing for a click on an Item while nothing is grabbed', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onValueChange }} />)

      await user.click(text(DATES))
      await settle()

      expect(onValueChange).not.toHaveBeenCalled()
      expectNotGrabbed()
      expect(announced()).toBe('')
    })

    it('does not drop on a click on an input of an Item', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<ItemActivator rootProps={{ onValueChange }} />)
      await user.click(handle(BANANAS))

      await user.click(control('input', DATES))
      await settle()

      expect(onValueChange).not.toHaveBeenCalled()
      expect(order()).toEqual(FRUITS)
    })

    it('cancels on Escape after a click grab', async () => {
      const { user } = await render(<Basic />)
      await user.click(handle(BANANAS))

      await user.keyboard('{Escape}')

      expectNotGrabbed()
      expect(announced()).toBe(canceled(BANANAS, 2))
    })

    it('does not grab on a click when the Root is disabled', async () => {
      const { user } = await render(<Disabled />)

      await user.click(handle(BANANAS))

      expect(pressed(BANANAS)).toBe('false')
      expect(announced()).toBe('')
    })
  })

  describe('locked places', () => {
    it('makes a disabled Item’s Handle aria-disabled, still focusable, and picks nothing up on Enter', async () => {
      await render(<Locked />)

      expect(handle(APPLES)).toHaveAttribute('aria-disabled', 'true')
      expect(handle(APPLES)).toHaveAttribute('data-disabled')
      expect(handle(APPLES)).not.toHaveAttribute('disabled')
      await focus(handle(APPLES))
      expect(document.activeElement).toBe(handle(APPLES))

      await pressKey('Enter')
      await pressKey(' ')

      expect(pressed(APPLES)).toBe('false')
      expect(announced()).toBe('')
    })

    it('rechecks canMove when dropping an unchanged list', async () => {
      const onValueChange = vi.fn()
      let allowed = true
      const canMove = () => allowed
      await render(<Basic staticOrder="forward" rootProps={{ canMove, onValueChange }} />)
      await grabAndStep(BANANAS, ['ArrowDown'])
      expect(root()).toHaveAttribute('data-sorting')
      allowed = false
      await pressKey(' ')
      await settle()
      expect(onValueChange).not.toHaveBeenCalled()
      const names = Array.from(list().querySelectorAll('[data-name]'), (element) =>
        element.getAttribute('data-name'),
      )
      expect(names).toEqual(FRUITS)
      expectNotGrabbed()
    })

    it('calls canMove with the item, from, to and the committed value', async () => {
      const canMove = vi.fn(() => true)
      await render(<Basic rootProps={{ canMove }} />)
      await pick(BANANAS)

      await pressKey('ArrowUp')

      expect(canMove).toHaveBeenCalledWith({ item: BANANAS, from: 1, to: 0, value: FRUITS })
    })

    it('does nothing for Alt+ArrowUp on the Item below a refused place', async () => {
      const onValueChange = vi.fn()
      await render(<Locked rootProps={{ onValueChange }} />)
      await focus(handle(BANANAS))

      await altKey('ArrowUp')
      await settle()

      expect(onValueChange).not.toHaveBeenCalled()
      expect(order()).toEqual(FRUITS)
      expect(announced()).toBe('')
    })

    it('goes to place 2, not 1, on Home while Cherries is grabbed and place 1 is refused', async () => {
      const onValueChange = vi.fn()
      await render(<Locked rootProps={{ onValueChange }} />)
      await pick(CHERRIES)

      await pressKey('Home')
      await pressKey('Enter')
      await settle()

      expect(values(onValueChange)).toEqual([[APPLES, CHERRIES, BANANAS, DATES, ELDERBERRIES]])
      expect(details(onValueChange)).toMatchObject({ item: CHERRIES, from: 2, to: 1 })
    })

    it('passes over a refused place to the next allowed one in that direction, by step and by Alt', async () => {
      const onValueChange = vi.fn()
      await render(
        <Basic rootProps={{ onValueChange, canMove: ({ to }: { to: number }) => to !== 1 }} />,
      )
      await pick(CHERRIES)

      await pressKey('ArrowUp')
      await pressKey('Enter')
      await settle()
      expect(values(onValueChange)).toEqual([[CHERRIES, APPLES, BANANAS, DATES, ELDERBERRIES]])
      expect(details(onValueChange)).toMatchObject({ from: 2, to: 0 })

      await focus(handle(BANANAS))
      await altKey('ArrowUp')
      await settle()

      expect(values(onValueChange).at(-1)).toEqual([BANANAS, CHERRIES, APPLES, DATES, ELDERBERRIES])
      expect(details(onValueChange)).toMatchObject({ item: BANANAS, from: 2, to: 0 })
    })

    it('passes over a refused place for Alt+ArrowDown too', async () => {
      const onValueChange = vi.fn()
      await render(
        <Basic rootProps={{ onValueChange, canMove: ({ to }: { to: number }) => to !== 2 }} />,
      )
      await focus(handle(BANANAS))

      await altKey('ArrowDown')
      await settle()

      expect(values(onValueChange)).toEqual([[APPLES, CHERRIES, DATES, BANANAS, ELDERBERRIES]])
      expect(details(onValueChange)).toMatchObject({ from: 1, to: 3 })
    })

    it('makes a MoveButton aria-disabled when canMove refuses every place in its direction', async () => {
      await render(<Basic rootProps={{ canMove: ({ to }: { to: number }) => to >= 2 }} />)

      expect(move(BANANAS, 'previous')).toHaveAttribute('aria-disabled', 'true')
      expect(move(CHERRIES, 'previous')).toHaveAttribute('aria-disabled', 'true')
      expect(move(DATES, 'previous').getAttribute('aria-disabled')).not.toBe('true')
      expect(move(BANANAS, 'next').getAttribute('aria-disabled')).not.toBe('true')
    })

    it('makes “Move Bananas up” aria-disabled when place 0 is refused', async () => {
      await render(<Locked />)

      expect(move(BANANAS, 'previous')).toHaveAttribute('aria-disabled', 'true')
      expect(move(CHERRIES, 'previous').getAttribute('aria-disabled')).not.toBe('true')
      expect(move(APPLES, 'previous')).toHaveAttribute('aria-disabled', 'true')
      expect(move(APPLES, 'next')).toHaveAttribute('aria-disabled', 'true')
    })

    it('does nothing for a click-to-place on a refused place and keeps the grab', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Locked rootProps={{ onValueChange }} />)
      await user.click(handle(BANANAS))

      await user.click(text(APPLES))
      await settle()

      expect(onValueChange).not.toHaveBeenCalled()
      expect(order()).toEqual(FRUITS)
      expect(pressed(BANANAS)).toBe('true')
    })

    it('lets other Items move past a disabled one, so its index changes', async () => {
      const onValueChange = vi.fn()
      await render(<DisabledItem rootProps={{ onValueChange }} />)
      expect(item(CHERRIES)).toHaveAttribute('data-index', '2')
      await focus(handle(BANANAS))

      await altKey('ArrowDown')
      await settle()

      expect(values(onValueChange)).toEqual([BANANAS_DOWN])
      expect(item(CHERRIES)).toHaveAttribute('data-index', '1')
      expect(item(CHERRIES)).toHaveAttribute('data-disabled')
    })
  })

  describe('disabled and read-only', () => {
    it('makes every Handle and MoveButton aria-disabled and every part data-disabled when the Root is disabled', async () => {
      await render(<Disabled />)

      expect(root()).toHaveAttribute('data-disabled')
      expect(list()).toHaveAttribute('data-disabled')
      for (const name of FRUITS) {
        expect(item(name)).toHaveAttribute('data-disabled')
        expect(handle(name)).toHaveAttribute('aria-disabled', 'true')
        expect(handle(name)).toHaveAttribute('data-disabled')
        expect(handle(name)).not.toHaveAttribute('disabled')
        for (const to of ['previous', 'next']) {
          expect(move(name, to)).toHaveAttribute('aria-disabled', 'true')
          expect(move(name, to)).toHaveAttribute('data-disabled')
        }
      }
      expect(root().querySelectorAll('input[type="hidden"]:not([disabled])')).toHaveLength(0)
      expect(root().querySelectorAll('input[type="hidden"][disabled]')).toHaveLength(5)
    })

    it.each([
      { name: 'Disabled', Fixture: Disabled },
      { name: 'ReadOnly', Fixture: ReadOnly },
    ])(
      'moves nothing for a key, a click or a button when the Root is $name',
      async ({ Fixture }) => {
        const onValueChange = vi.fn()
        const { user } = await render(<Fixture rootProps={{ onValueChange }} />)

        await focus(handle(BANANAS))
        await pressKey('Enter')
        await pressKey(' ')
        await altKey('ArrowDown')
        await altKey('ArrowUp')
        await user.click(handle(BANANAS))
        await user.click(move(BANANAS, 'next'))
        await settle()

        expect(onValueChange).not.toHaveBeenCalled()
        expect(order()).toEqual(FRUITS)
        expect(pressed(BANANAS)).toBe('false')
        expect(announced()).toBe('')
      },
    )

    it('makes every Handle and MoveButton aria-disabled, marks data-readonly and submits the inputs when the Root is read-only', async () => {
      await render(<ReadOnly />)

      expect(root()).toHaveAttribute('data-readonly')
      expect(root()).not.toHaveAttribute('data-disabled')
      expect(list()).not.toHaveAttribute('data-disabled')
      for (const name of FRUITS) {
        expect(item(name)).not.toHaveAttribute('data-disabled')
        expect(handle(name)).toHaveAttribute('aria-disabled', 'true')
        expect(handle(name)).not.toHaveAttribute('data-disabled')
        expect(move(name, 'next')).toHaveAttribute('aria-disabled', 'true')
        expect(move(name, 'next')).not.toHaveAttribute('data-disabled')
      }
      expect(hiddenValues()).toEqual(FRUITS)
      expect(root().querySelectorAll('input[type="hidden"][disabled]')).toHaveLength(0)
    })

    it('has no data-readonly on a Root that is not read-only', async () => {
      await render(<Basic />)

      expect(root()).not.toHaveAttribute('data-readonly')
    })

    it.each([{ name: 'disabled' as const }, { name: 'readOnly' as const }])(
      'cancels a grab when the Root becomes $name',
      async ({ name }) => {
        const onValueChange = vi.fn()
        const app = remote<{ disable(): void; readOnly(): void }>()
        await render(<Switchable remote={app} rootProps={{ onValueChange }} />)
        await grabAndStep(BANANAS, ['ArrowDown'])
        expect(pressed(BANANAS)).toBe('true')

        await perform(() => app.current![name === 'disabled' ? 'disable' : 'readOnly']())
        await settle()

        expect(pressed(BANANAS)).toBe('false')
        expect(root()).not.toHaveAttribute('data-sorting')
        expect(onValueChange).not.toHaveBeenCalled()
        expect(announced()).toBe(canceled(BANANAS, 2))
      },
    )

    it('makes a disabled Item’s Handle and MoveButtons aria-disabled and data-disabled and moves nothing by them', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<DisabledItem rootProps={{ onValueChange }} />)

      expect(item(CHERRIES)).toHaveAttribute('data-disabled')
      expect(handle(CHERRIES)).toHaveAttribute('aria-disabled', 'true')
      expect(handle(CHERRIES)).toHaveAttribute('data-disabled')
      expect(move(CHERRIES, 'previous')).toHaveAttribute('aria-disabled', 'true')
      expect(move(CHERRIES, 'next')).toHaveAttribute('aria-disabled', 'true')
      expect(item(BANANAS)).not.toHaveAttribute('data-disabled')
      expect(handle(BANANAS).getAttribute('aria-disabled')).not.toBe('true')

      await focus(handle(CHERRIES))
      await pressKey('Enter')
      await altKey('ArrowDown')
      await user.click(move(CHERRIES, 'next'))
      await settle()

      expect(onValueChange).not.toHaveBeenCalled()
      expect(pressed(CHERRIES)).toBe('false')
    })

    it('puts the native disabled attribute on a disabled Item’s Handle when focusableWhenDisabled is false', async () => {
      await render(<DisabledItem handleProps={() => ({ focusableWhenDisabled: false })} />)

      expect(handle(CHERRIES)).toHaveAttribute('disabled')
      expect(handle(BANANAS)).not.toHaveAttribute('disabled')
    })

    it('disables the parts of a Root inside a disabled Field', async () => {
      await render(<Basic fieldProps={{ disabled: true }} />)

      expect(root()).toHaveAttribute('data-disabled')
      expect(handle(BANANAS)).toHaveAttribute('aria-disabled', 'true')
      expect(move(BANANAS, 'next')).toHaveAttribute('aria-disabled', 'true')
    })
  })

  describe('value and events', () => {
    it('keeps the order in its own state and shows it, uncontrolled', async () => {
      const onValueChange = vi.fn()
      await render(
        <Basic defaultValue={[CHERRIES, BANANAS, APPLES]} rootProps={{ onValueChange }} />,
      )
      expect(order()).toEqual([CHERRIES, BANANAS, APPLES])

      await focus(handle(CHERRIES))
      await altKey('ArrowDown')
      await settle()

      expect(order()).toEqual([BANANAS, CHERRIES, APPLES])
      expect(values(onValueChange)).toEqual([[BANANAS, CHERRIES, APPLES]])
      expect(hiddenValues()).toEqual([BANANAS, CHERRIES, APPLES])
    })

    it('reports a new array, not the old one', async () => {
      const onValueChange = vi.fn()
      const defaultValue = [...FRUITS]
      await render(<Basic defaultValue={defaultValue} rootProps={{ onValueChange }} />)
      await focus(handle(BANANAS))

      await altKey('ArrowDown')
      await settle()

      expect(values(onValueChange)[0]).not.toBe(defaultValue)
      expect(defaultValue).toEqual(FRUITS)
    })

    it('shows the value the app passes and moves only when the app does, controlled', async () => {
      const onValueChange = vi.fn()
      await render(<Controlled onValueChange={onValueChange} frozen />)
      await focus(handle(BANANAS))

      await altKey('ArrowDown')
      await settle()

      expect(values(onValueChange)).toEqual([BANANAS_DOWN])
      expect(order()).toEqual(FRUITS)
      expect(hiddenValues()).toEqual(FRUITS)
    })

    it('follows the app’s new value: order, data-index and hidden inputs, with no onValueChange and no announcement', async () => {
      const onValueChange = vi.fn()
      const next = [ELDERBERRIES, DATES, CHERRIES, BANANAS, APPLES]
      await render(<Controlled next={next} onValueChange={onValueChange} />)

      await perform(() => byTestId('set-value').click())
      await settle()

      expect(order()).toEqual(next)
      expect(itemsOf().map((element) => element.getAttribute('data-index'))).toEqual([
        '0',
        '1',
        '2',
        '3',
        '4',
      ])
      expect(hiddenValues()).toEqual(next)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(announced()).toBe('')
    })

    it('commits a controlled move through the app', async () => {
      const onValueChange = vi.fn()
      await render(<Controlled onValueChange={onValueChange} />)
      await focus(handle(BANANAS))

      await altKey('ArrowDown')
      await settle()

      expect(order()).toEqual(BANANAS_DOWN)
      expect(item(BANANAS)).toHaveAttribute('data-index', '2')
    })

    it.each([
      {
        name: 'a keyboard drop',
        run: async () => {
          await pick(BANANAS)
          await pressKey('ArrowDown')
          await pressKey('Enter')
        },
        reason: 'keyboard',
        expected: { item: BANANAS, from: 1, to: 2 },
      },
      {
        name: 'Alt+ArrowUp',
        run: async () => {
          await focus(handle(DATES))
          await altKey('ArrowUp')
        },
        reason: 'keyboard',
        expected: { item: DATES, from: 3, to: 2 },
      },
      {
        name: 'a MoveButton',
        run: async () => {
          await act(async () => move(CHERRIES, 'next').click())
        },
        reason: 'trigger-press',
        expected: { item: CHERRIES, from: 2, to: 3 },
      },
      {
        name: 'a click-to-place',
        run: async () => {
          await act(async () => handle(ELDERBERRIES).click())
          await act(async () => text(APPLES).click())
        },
        reason: 'pointer',
        expected: { item: ELDERBERRIES, from: 4, to: 0 },
      },
      {
        name: 'actionsRef.move',
        run: async (actionsRef: { current: any }) => {
          await act(async () => {
            actionsRef.current.move(APPLES, 3)
          })
        },
        reason: 'imperative-action',
        expected: { item: APPLES, from: 0, to: 3 },
      },
    ])('reports the reason, item, from and to of $name', async ({ run, reason, expected }) => {
      const onValueChange = vi.fn()
      const actionsRef: { current: any } = { current: null }
      await render(<Basic rootProps={{ onValueChange, actionsRef }} />)

      await run(actionsRef)
      await settle()

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(details(onValueChange)).toMatchObject({ reason, isCanceled: false, ...expected })
      expect(typeof details(onValueChange).cancel).toBe('function')
    })

    it('keeps the value, clears the preview, keeps focus and announces nothing when onValueChange cancels a drop', async () => {
      const onValueChange = vi.fn((_value: unknown, eventDetails: any) => eventDetails.cancel())
      await render(<Basic rootProps={{ onValueChange }} />)
      await pick(BANANAS)
      await pressKey('ArrowDown')
      const before = announced()

      await pressKey('Enter')
      await settle()

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(order()).toEqual(FRUITS)
      expect(root()).not.toHaveAttribute('data-sorting')
      expect(shiftedNames()).toEqual([])
      expect(document.activeElement).toBe(handle(BANANAS))
      expect(announced()).toBe(before)
      expect(announced()).not.toContain('dropped')
    })

    it('compares items with isItemEqualToValue: a value of new objects finds its Items', async () => {
      const onValueChange = vi.fn()
      await render(<Objects rootProps={{ onValueChange }} />)
      await focus(handle(BANANAS))

      await altKey('ArrowDown')
      await settle()

      expect(values(onValueChange)[0].map((entry: { id: string }) => entry.id)).toEqual(
        BANANAS_DOWN.map((name) => name.toLowerCase()),
      )
      expect(details(onValueChange).item).toEqual({ id: 'bananas', name: BANANAS })
    })
  })

  describe('actions', () => {
    it('commits actionsRef.move as a MoveButton would: reason imperative-action, announced, focus not moved, true', async () => {
      const onValueChange = vi.fn()
      const actionsRef: { current: any } = { current: null }
      await render(<Basic rootProps={{ onValueChange, actionsRef }} />)
      await focus(byTestId('after'))
      let result: boolean | undefined

      await act(async () => {
        result = actionsRef.current.move(DATES, 0)
      })
      await settle()

      expect(result).toBe(true)
      expect(values(onValueChange)).toEqual([[DATES, APPLES, BANANAS, CHERRIES, ELDERBERRIES]])
      expect(details(onValueChange)).toMatchObject({ reason: 'imperative-action', item: DATES })
      expect(announced()).toBe(moved(DATES, 1))
      expect(document.activeElement).toBe(byTestId('after'))
    })

    it.each([
      { name: 'an item that is not in the value', item: 'Moon', to: 1 },
      { name: 'its own index', item: BANANAS, to: 1 },
      { name: 'an index below 0', item: BANANAS, to: -1 },
      { name: 'an index past the end', item: BANANAS, to: 5 },
    ])('returns false and commits nothing for $name', async ({ item: target, to }) => {
      const onValueChange = vi.fn()
      const actionsRef: { current: any } = { current: null }
      await render(<Basic rootProps={{ onValueChange, actionsRef }} />)
      let result: boolean | undefined

      await act(async () => {
        result = actionsRef.current.move(target, to)
      })

      expect(result).toBe(false)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(order()).toEqual(FRUITS)
    })

    it('returns false for a disabled item and for a refused place', async () => {
      const onValueChange = vi.fn()
      const actionsRef: { current: any } = { current: null }
      await render(<Locked rootProps={{ onValueChange, actionsRef }} />)
      const results: boolean[] = []

      await act(async () => {
        results.push(actionsRef.current.move(APPLES, 2))
        results.push(actionsRef.current.move(CHERRIES, 0))
      })

      expect(results).toEqual([false, false])
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('returns false when the change was canceled', async () => {
      const onValueChange = vi.fn((_value: unknown, eventDetails: any) => eventDetails.cancel())
      const actionsRef: { current: any } = { current: null }
      await render(<Basic rootProps={{ onValueChange, actionsRef }} />)
      let result: boolean | undefined

      await act(async () => {
        result = actionsRef.current.move(BANANAS, 3)
      })

      expect(result).toBe(false)
      expect(order()).toEqual(FRUITS)
      expect(announced()).toBe('')
    })

    it('cancels a grab with actionsRef.cancel()', async () => {
      const onValueChange = vi.fn()
      const actionsRef: { current: any } = { current: null }
      await render(<Basic rootProps={{ onValueChange, actionsRef }} />)
      await grabAndStep(BANANAS, ['ArrowDown'])

      await act(async () => {
        actionsRef.current.cancel()
      })
      await settle()

      expectNotGrabbed()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(announced()).toBe(canceled(BANANAS, 2))
      expect(dispatchKey(document.body, 'ArrowDown')).toBe(true)
    })

    it('does nothing for actionsRef.cancel() with nothing in progress', async () => {
      const actionsRef: { current: any } = { current: null }
      await render(<Basic rootProps={{ actionsRef }} />)

      await act(async () => {
        actionsRef.current.cancel()
      })

      expect(announced()).toBe('')
      expectNotGrabbed()
    })
  })

  describe('outside changes', () => {
    it('cancels a grab when the app sets a new value, announcing the cancel', async () => {
      const onValueChange = vi.fn()
      const app = remote<{ set(value: readonly unknown[]): void }>()
      await render(<Controlled remote={app} onValueChange={onValueChange} />)
      await grabAndStep(BANANAS, ['ArrowDown'])
      expect(pressed(BANANAS)).toBe('true')

      await setValueByApp(app, SWAPPED)
      await settle()

      expectNotGrabbed()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(order()).toEqual(SWAPPED)
      expect(announced()).toBe(canceled(BANANAS, 2))
    })

    it('cancels a grab when its Item unmounts and leaves no key of the page swallowed', async () => {
      const without = [APPLES, CHERRIES, DATES, ELDERBERRIES]
      const app = remote<{ set(value: readonly unknown[]): void }>()
      await render(<Controlled remote={app} />)
      await pick(BANANAS)
      await pressKey('ArrowDown')

      await setValueByApp(app, without)
      await settle()

      expect(queryItem(BANANAS)).toBe(null)
      expect(root()).not.toHaveAttribute('data-sorting')
      for (const key of ['ArrowDown', 'ArrowUp', 'Escape', 'Enter', 'Home']) {
        expect(dispatchKey(document.body, key)).toBe(true)
      }
    })

    it('removes every capture keydown listener it added when a grab ends from outside', async () => {
      const recorder = recordCaptureKeydown()
      try {
        const app = remote<{ set(value: readonly unknown[]): void }>()
        await render(<Controlled remote={app} />)
        const targets = [document, document.documentElement, document.body, window]
        const baseline = recorder.attached(targets)
        await pick(BANANAS)

        await setValueByApp(app, [APPLES, CHERRIES])
        await settle()

        expect(recorder.attached(targets)).toBe(baseline)
      } finally {
        recorder.restore()
      }
    })

    it('keeps announcing nothing for a change of the app', async () => {
      await render(<Controlled />)

      await perform(() => byTestId('set-value').click())
      await settle()

      expect(announced()).toBe('')
    })
  })

  describe('announcements', () => {
    it.each([
      {
        name: 'pickedUp',
        labels: { pickedUp: 'Grabbed {name} {position}/{count}' },
        run: async () => pick(BANANAS),
        expected: 'Grabbed Bananas 2/5',
      },
      {
        name: 'dropped',
        labels: { dropped: 'Put {name} at {position}' },
        run: async () => {
          await pick(BANANAS)
          await pressKey('Enter')
        },
        expected: 'Put Bananas at 2',
      },
      {
        name: 'canceled',
        labels: { canceled: 'Undone: {name} stays at {position}' },
        run: async () => {
          await pick(BANANAS)
          await pressKey('Escape')
        },
        expected: 'Undone: Bananas stays at 2',
      },
      {
        name: 'moved',
        labels: { moved: '{name} -> {position}' },
        run: async () => {
          await focus(handle(BANANAS))
          await altKey('ArrowDown')
        },
        expected: 'Bananas -> 3',
      },
    ])('writes the app’s labels.$name', async ({ labels, run, expected }) => {
      await render(<Basic rootProps={{ labels }} />)

      await run()
      await settle()

      expect(announced()).toBe(expected)
    })

    it('turns a text off with an empty string', async () => {
      await render(<Basic rootProps={{ labels: { moved: '' } }} />)
      await focus(handle(BANANAS))

      await altKey('ArrowDown')
      await settle()

      expect(announced()).toBe('')
      expect(order()).toEqual(BANANAS_DOWN)
    })

    it('announces the count of the list, the position and the label of an object item', async () => {
      await render(
        <Objects
          rootProps={{
            itemToStringLabel: (entry: { name: string }) => entry.name.toUpperCase(),
          }}
        />,
      )

      await pick(DATES)

      expect(announced()).toBe(pickedUp('DATES', 4))
      expect(handle(DATES)).toHaveAttribute('aria-label', 'Reorder DATES')
    })

    it('announces nothing when onValueChange cancels a MoveButton or an Alt move', async () => {
      const onValueChange = vi.fn((_value: unknown, eventDetails: any) => eventDetails.cancel())
      const { user } = await render(<Basic rootProps={{ onValueChange }} />)

      await user.click(move(BANANAS, 'next'))
      await focus(handle(CHERRIES))
      await altKey('ArrowUp')
      await settle()

      expect(announced()).toBe('')
    })
  })

  describe('focus after a move', () => {
    it('keeps focus on the Handle of the moved Item after Alt+ArrowDown', async () => {
      await render(<Basic />)
      await focus(handle(BANANAS))

      await altKey('ArrowDown')
      await settle()

      expect(order()).toEqual(BANANAS_DOWN)
      expect(document.activeElement).toBe(handle(BANANAS))
    })

    it('puts focus back on the grabbed Handle after a click-to-place', async () => {
      const { user } = await render(<Basic />)
      await user.click(handle(BANANAS))

      await user.click(text(DATES))
      await settle()

      expect(document.activeElement).toBe(handle(BANANAS))
    })

    it('keeps focus on the pressed MoveButton of the moved Item', async () => {
      const { user } = await render(<Ends />)

      await user.click(move(DATES, 'first'))
      await settle()

      expect(order()[0]).toBe(DATES)
      expect(document.activeElement).toBe(move(DATES, 'first'))
    })

    it('does not move focus for actionsRef.move', async () => {
      const actionsRef: { current: any } = { current: null }
      await render(<Basic rootProps={{ actionsRef }} />)
      await focus(handle(CHERRIES))

      await act(async () => {
        actionsRef.current.move(APPLES, 4)
      })
      await settle()

      expect(document.activeElement).toBe(handle(CHERRIES))
    })

    it('leaves focus where it is after a drop that changes nothing', async () => {
      await render(<Basic />)
      await pick(BANANAS)

      await pressKey('Enter')
      await settle()

      expect(document.activeElement).toBe(handle(BANANAS))
    })
  })

  describe('nested lists', () => {
    it('moves only the inner item on Alt+ArrowDown on an inner Handle, and calls only the inner onValueChange', async () => {
      const outer = vi.fn()
      const inner = vi.fn()
      await render(
        <Nested
          outerProps={{ rootProps: { onValueChange: outer } }}
          innerProps={{ rootProps: { onValueChange: inner, name: 'inner' } }}
        />,
      )
      await focus(handle('x1', '-inner'))

      expect(await altKey('ArrowDown')).toBe(false)
      await settle()

      expect(values(inner)).toEqual([['x2', 'x1', 'x3']])
      expect(outer).not.toHaveBeenCalled()
      expect(order()).toEqual([APPLES, BANANAS, CHERRIES])
      expect(order('-inner')).toEqual(['x2', 'x1', 'x3'])
    })

    it('grabs only the outer item on Enter on an outer Handle', async () => {
      await render(<Nested />)

      await pick(BANANAS)

      expect(pressed(BANANAS)).toBe('true')
      expect(root()).toHaveAttribute('data-sorting')
      expect(root('-inner')).not.toHaveAttribute('data-sorting')
      for (const name of ['x1', 'x2', 'x3']) {
        expect(handle(name, '-inner')).toHaveAttribute('aria-pressed', 'false')
      }
      expect(announced()).toBe(pickedUp(BANANAS, 2, 3))
      expect(announced('-inner')).toBe('')
    })

    it('grabs only the inner item on Enter on an inner Handle and handles its keys once', async () => {
      const outer = vi.fn()
      const inner = vi.fn()
      await render(
        <Nested
          outerProps={{ rootProps: { onValueChange: outer } }}
          innerProps={{ rootProps: { onValueChange: inner, name: 'inner' } }}
        />,
      )
      await focus(handle('x1', '-inner'))
      await pressKey('Enter')
      await pressKey('ArrowDown')
      await pressKey('Enter')
      await settle()

      expect(values(inner)).toEqual([['x2', 'x1', 'x3']])
      expect(outer).not.toHaveBeenCalled()
      expect(root()).not.toHaveAttribute('data-sorting')
      expect(announced('-inner')).toBe(dropped('x1', 2, 3))
      expect(announced()).toBe('')
    })

    it('keeps an Escape that cancels the inner grab from touching the outer Root', async () => {
      await render(<Nested />)
      await focus(handle('x1', '-inner'))
      await pressKey('Enter')
      expect(pressed('x1', '-inner')).toBe('true')

      expect(await pressKey('Escape')).toBe(false)

      expect(pressed('x1', '-inner')).toBe('false')
      expect(announced('-inner')).toBe(canceled('x1', 1, 3))
      expect(announced()).toBe('')
    })

    it('moves an inner item with its own MoveButton and not an outer one', async () => {
      const outer = vi.fn()
      const inner = vi.fn()
      const { user } = await render(
        <Nested
          outerProps={{ rootProps: { onValueChange: outer } }}
          innerProps={{ rootProps: { onValueChange: inner, name: 'inner' } }}
        />,
      )

      await user.click(move('x2', 'next', '-inner'))
      await settle()

      expect(values(inner)).toEqual([['x1', 'x3', 'x2']])
      expect(outer).not.toHaveBeenCalled()
    })
  })

  describe('several roots', () => {
    it('keeps a session of one Root from touching another’s parts or status', async () => {
      await render(<Two />)

      await pick(BANANAS)

      expect(pressed(BANANAS)).toBe('true')
      expect(pressed(BANANAS, '-2')).toBe('false')
      expect(root()).toHaveAttribute('data-sorting')
      expect(root('-2')).not.toHaveAttribute('data-sorting')
      expect(announced()).toBe(pickedUp(BANANAS, 2))
      expect(announced('-2')).toBe('')
      expect(statusRegion()).not.toBe(statusRegion('-2'))
    })

    it('gives each Root its own instructions element', async () => {
      await render(<Two />)

      const first = instructionsOf(handle(APPLES))[0]
      const second = instructionsOf(handle(APPLES, '-2'))[0]
      expect(first).not.toBe(second)
      expect(first.id).not.toBe(second.id)
      expect(root().contains(first)).toBe(true)
      expect(root('-2').contains(second)).toBe(true)
    })

    it('moves one Root at a time by keys', async () => {
      const first = vi.fn()
      const second = vi.fn()
      await render(
        <Two
          first={{ rootProps: { onValueChange: first } }}
          second={{ rootProps: { onValueChange: second } }}
        />,
      )
      await focus(handle(BANANAS, '-2'))

      await altKey('ArrowDown')
      await settle()

      expect(second).toHaveBeenCalledTimes(1)
      expect(first).not.toHaveBeenCalled()
      expect(order()).toEqual(FRUITS)
      expect(order('-2')).toEqual(BANANAS_DOWN)
    })
  })

  describe('forms', () => {
    it('submits one entry per item under name, in order', async () => {
      await render(<InForm />)

      expect(hiddenValues()).toEqual(FRUITS)
      expect(root().querySelectorAll('input[type="hidden"][name="fruits"]')).toHaveLength(5)
      expect(entries(form(), 'fruits')).toEqual(FRUITS)
    })

    it('submits the new order after a move', async () => {
      await render(<InForm />)
      await focus(handle(BANANAS))

      await altKey('ArrowDown')
      await settle()

      expect(entries(form(), 'fruits')).toEqual(BANANAS_DOWN)
      expect(hiddenValues()).toEqual(BANANAS_DOWN)
    })

    it('puts the form attribute on every hidden input and submits into the outside form', async () => {
      const outside = outsideForm(cleanups)
      await render(<Basic rootProps={{ form: 'outside-form' }} />)

      for (const input of root().querySelectorAll<HTMLInputElement>('input[type="hidden"]')) {
        expect(input.getAttribute('form')).toBe('outside-form')
      }
      expect(entries(outside, 'fruits')).toEqual(FRUITS)
    })

    it('submits itemToStringValue and announces itemToStringLabel for object items', async () => {
      await render(<Objects form />)

      expect(entries(form(), 'fruits')).toEqual(FRUITS.map((name) => name.toLowerCase()))
      await pick(BANANAS)
      expect(announced()).toBe(pickedUp(BANANAS, 2))
    })

    it('submits under the Field’s name when the Field has one', async () => {
      await render(<InForm fieldProps={{ name: 'priority' }} />)

      expect(hiddenValues('', 'priority')).toEqual(FRUITS)
      expect(hiddenValues('', 'fruits')).toEqual([])
      expect(entries(form(), 'priority')).toEqual(FRUITS)
    })

    it('submits through a form submit event', async () => {
      const onSubmit = createEntriesSpy('fruits')
      await render(<InForm onSubmit={onSubmit} />)
      await focus(handle(BANANAS))
      await altKey('ArrowDown')
      await settle()

      await perform(() => form().requestSubmit())

      expect(onSubmit.mock.results.map((result) => result.value)).toEqual([BANANAS_DOWN])
    })

    it('resets through the replacement owner in the same task', async () => {
      const original = document.body.appendChild(document.createElement('form'))
      original.id = 'owner'
      cleanups.push(() => original.remove())
      const onValueChange = vi.fn()
      await render(
        <Controlled
          staticOrder="forward"
          rootProps={{ form: 'owner' }}
          onValueChange={onValueChange}
        />,
      )
      await focus(handle(BANANAS))
      await altKey('ArrowDown')
      await settle()
      expect(values(onValueChange)).toEqual([BANANAS_DOWN])
      const replacement = document.createElement('form')
      replacement.id = 'owner'
      cleanups.push(() => replacement.remove())
      original.replaceWith(replacement)
      await resetForm(replacement)
      expect(values(onValueChange)).toEqual([BANANAS_DOWN, FRUITS])
    })

    it('restores the default order on form reset one task later, reason none, announcing nothing new', async () => {
      const onValueChange = vi.fn()
      await render(<InForm rootProps={{ onValueChange }} />)
      await focus(handle(BANANAS))
      await altKey('ArrowDown')
      await settle()
      const before = announced()
      onValueChange.mockClear()

      form().reset()
      expect(order()).toEqual(BANANAS_DOWN)
      expect(onValueChange).not.toHaveBeenCalled()
      await afterTasks()
      await settle()

      expect(order()).toEqual(FRUITS)
      expect(hiddenValues()).toEqual(FRUITS)
      expect(entries(form(), 'fruits')).toEqual(FRUITS)
      expect(reasons(onValueChange)).toEqual(['none'])
      expect(values(onValueChange)).toEqual([FRUITS])
      expect(['', before]).toContain(announced())
    })

    it('restores the defaultValue, not the first render’s value, on reset', async () => {
      await render(<InForm defaultValue={[CHERRIES, APPLES, BANANAS]} />)
      await focus(handle(CHERRIES))
      await altKey('ArrowDown')
      await settle()
      expect(order()).toEqual([APPLES, CHERRIES, BANANAS])

      await resetForm(form())
      await settle()

      expect(order()).toEqual([CHERRIES, APPLES, BANANAS])
    })

    it('keeps the order when the reset event is default-prevented', async () => {
      await render(<InForm />)
      await focus(handle(BANANAS))
      await altKey('ArrowDown')
      await settle()
      form().addEventListener('reset', preventDefault)
      cleanups.push(() => form().removeEventListener('reset', preventDefault))

      await resetForm(form())
      await settle()

      expect(order()).toEqual(BANANAS_DOWN)
    })

    it('cancels a grab on form reset', async () => {
      await render(<InForm />)
      await grabAndStep(BANANAS, ['ArrowDown'])

      await resetForm(form())
      await settle()

      expectNotGrabbed()
      expect(order()).toEqual(FRUITS)
    })

    it('handles nothing after unmount: a reset of its form is ignored', async () => {
      const onValueChange = vi.fn()
      const outside = outsideForm(cleanups)
      const { unmount } = await render(
        <Basic rootProps={{ form: 'outside-form', onValueChange, defaultValue: FRUITS }} />,
      )
      unmount()

      await resetForm(outside)

      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('field', () => {
    it('sets data-dirty after a move and not after moving back, on the Field and the Root', async () => {
      await render(<Basic />)
      expect(byTestId('field')).not.toHaveAttribute('data-dirty')
      await focus(handle(BANANAS))

      await altKey('ArrowDown')
      await settle()
      expect(byTestId('field')).toHaveAttribute('data-dirty')
      expect(root()).toHaveAttribute('data-dirty')

      await altKey('ArrowUp')
      await settle()
      expect(byTestId('field')).not.toHaveAttribute('data-dirty')
      expect(root()).not.toHaveAttribute('data-dirty')
    })

    it('sets data-touched when focus leaves the Root, not while it moves inside', async () => {
      const { user } = await render(<Basic />)
      await focus(handle(BANANAS))
      await focus(move(BANANAS, 'next'))
      await settle()
      expect(byTestId('field')).not.toHaveAttribute('data-touched')

      await user.click(byTestId('after'))

      expect(byTestId('field')).toHaveAttribute('data-touched')
      expect(root()).toHaveAttribute('data-touched')
    })

    it('sets data-filled while the value is not empty', async () => {
      await render(<Basic />)
      expect(root()).toHaveAttribute('data-filled')
    })

    it('does not set data-filled for an empty value', async () => {
      await render(<Empty />)
      expect(root()).not.toHaveAttribute('data-filled')
    })

    it('gives Field’s validate the value and marks the Field invalid with its message', async () => {
      const validate = vi.fn((value: unknown) =>
        Array.isArray(value) && value[0] === BANANAS ? 'Bananas cannot lead' : null,
      )
      const { user } = await render(<Basic fieldProps={{ validate, validationMode: 'onBlur' }} />)
      await focus(handle(BANANAS))
      await altKey('ArrowUp')
      await settle()

      await user.click(byTestId('after'))
      await settle()

      expect(validate).toHaveBeenCalled()
      expect(validate.mock.calls.at(-1)![0]).toEqual(BANANAS_UP)
      expect(byTestId('field')).toHaveAttribute('data-invalid')
    })

    it('names the List by Field.Label and nothing else', async () => {
      await render(<Basic />)

      expect(list().getAttribute('aria-labelledby')).toContain(fieldLabel().id)
      expect(root()).not.toHaveAttribute('aria-labelledby')
    })
  })

  describe('warnings', () => {
    useWarningClock()

    it.skipIf(!isJSDOM)(
      'warns once for an Item whose value is not in the Root’s value',
      async () => {
        await expect(async () => {
          await render(<Basic extraItem="Moon" />)
          await flushWarnings()
        }).toWarnDev(ITEM_NOT_IN_VALUE)

        await expect(async () => {
          await tick(1000)
        }).not.toWarnDev()
      },
    )

    it.skipIf(!isJSDOM)('warns for two equal items, naming their indices', async () => {
      await expect(async () => {
        await render(<Basic defaultValue={[APPLES, BANANAS, APPLES]} keyByIndex />)
        await flushWarnings()
      }).toWarnDev(EQUAL_ITEMS)
    })

    it.skipIf(!isJSDOM)(
      'warns for Items rendered in an order that differs from the value',
      async () => {
        await expect(async () => {
          await render(<Basic staticOrder="reversed" />)
          await flushWarnings()
        }).toWarnDev(OUT_OF_ORDER)
      },
    )

    it.skipIf(!isJSDOM)('warns for an Item with neither a Handle nor a MoveButton', async () => {
      await expect(async () => {
        await render(<Basic handles={false} buttons="none" />)
        await flushWarnings()
      }).toWarnDev(NO_CONTROL)
    })

    it.skipIf(!isJSDOM)('warns for a Handle outside an Item', async () => {
      await expect(async () => {
        await render(<Basic outsideHandle />)
        await flushWarnings()
      }).toWarnDev(HANDLE_OUTSIDE)
    })

    it.skipIf(!isJSDOM)('warns for a MoveButton outside an Item', async () => {
      await expect(async () => {
        await render(<Basic outsideMoveButton />)
        await flushWarnings()
      }).toWarnDev(MOVE_OUTSIDE)
    })

    it.skipIf(!isJSDOM)(
      'warns for a Handle with visible text and an aria-label from labels.handle',
      async () => {
        await expect(async () => {
          await render(<Basic handleText="Drag" />)
          await flushWarnings()
        }).toWarnDev(HANDLE_TEXT)
      },
    )

    it.skipIf(!isJSDOM)('warns nothing for a Handle with visible text the app named', async () => {
      await expect(async () => {
        await render(
          <Basic handleText="Drag" handleProps={(name) => ({ 'aria-label': `Drag ${name}` })} />,
        )
        await flushWarnings()
      }).not.toWarnDev()
    })

    it.skipIf(!isJSDOM)(
      'warns nothing for Basic, Ends or a list with one Handle per Item and no MoveButton',
      async () => {
        await expect(async () => {
          await render(<Basic />)
          await render(<Basic suffix="-2" buttons="none" />)
          await render(<Ends suffix="-3" handles={false} />)
          await flushWarnings()
        }).not.toWarnDev()
      },
    )
  })

  describe('server and hydration', () => {
    it('renders the List, the Items, the Handles, the MoveButtons, the instructions, the empty status and the hidden inputs from the value', async () => {
      const { container } = await renderToString(<Basic />)
      const server = (testId: string) =>
        container.querySelector(`[data-testid="${testId}"]`) as HTMLElement

      expect(server('list')).toHaveAttribute('role', 'list')
      const items = Array.from(server('list').children) as HTMLElement[]
      expect(items.map((element) => element.getAttribute('data-name'))).toEqual(FRUITS)
      for (const name of FRUITS) {
        const element = server(`handle-${name.toLowerCase()}`)
        expect(element).toHaveAttribute('aria-label', `Reorder ${name}`)
        expect(element).toHaveAttribute('aria-pressed', 'false')
        expect(element.getAttribute('aria-describedby')).toBeTruthy()
      }
      const describedBy = server('handle-apples').getAttribute('aria-describedby')!
      const instructions = container.querySelector(`[id="${describedBy}"]`) as HTMLElement
      expect(instructions.textContent).toBe(DEFAULT_LABELS.instructions)
      expect(server('move-apples-previous')).toHaveAttribute('aria-disabled', 'true')
      expect(server('move-elderberries-next')).toHaveAttribute('aria-disabled', 'true')
      expect(server('move-bananas-next').getAttribute('aria-disabled')).not.toBe('true')
      const region = server('root').querySelector(':scope > [role="status"]') as HTMLElement
      expect(region.textContent).toBe('')
      const hidden = Array.from(
        server('root').querySelectorAll<HTMLInputElement>(':scope > input[type="hidden"]'),
      )
      expect(hidden.map((input) => input.value)).toEqual(FRUITS)
    })

    it('calls canMove on the server too, for the MoveButtons’ aria-disabled', async () => {
      const { container } = await renderToString(
        <Basic rootProps={{ canMove: ({ to }: { to: number }) => to >= 2 }} />,
      )

      expect(container.querySelector('[data-testid="move-bananas-previous"]')).toHaveAttribute(
        'aria-disabled',
        'true',
      )
      expect(container.querySelector('[data-testid="move-dates-previous"]')).not.toHaveAttribute(
        'aria-disabled',
      )
    })

    it('renders no preview variable, no data-sorting and nothing measured', async () => {
      const { container } = await renderToString(<Basic />)

      expect(container.innerHTML).not.toContain('data-sorting')
      expect(container.innerHTML).not.toMatch(/--sortable-item-translate-[xy]:/)
      expect(container.innerHTML).not.toContain('data-dragging')
    })

    it('hydrates without a mismatch and then works', async () => {
      const { hydrate } = await renderToString(<Basic />)

      await expect(async () => {
        await expect(async () => {
          await hydrate()
        }).not.toErrorDev()
      }).not.toWarnDev()
      await settle()
      await focus(handle(BANANAS))
      await altKey('ArrowDown')
      await settle()

      expect(order()).toEqual(BANANAS_DOWN)
      expect(screen.getByRole('list', { name: 'Priorities' })).toBe(list())
      // The harness removes the server container outside act, and Chromium blurs a removed focused element.
      await act(() => handle(BANANAS).blur())
    })
  })

  describe('unmount', () => {
    describe('with fake timers', () => {
      useWarningClock()

      it('fires nothing after unmount in the middle of a grab: no warning, no pending step, no reset handling', async () => {
        const onValueChange = vi.fn()
        const outside = outsideForm(cleanups)
        const { unmount } = await render(
          <Basic rootProps={{ form: 'outside-form', onValueChange }} />,
        )
        await pick(BANANAS)
        await pressKey('ArrowDown')
        const region = statusRegion()
        unmount()

        await expect(async () => {
          await expect(async () => {
            outside.reset()
            await tick(1000)
          }).not.toErrorDev()
        }).not.toWarnDev()

        expect(onValueChange).not.toHaveBeenCalled()
        expect(region.textContent).toBe('')
      })
    })

    it('leaves no key of the page swallowed after unmount in the middle of a grab', async () => {
      const { unmount } = await render(<Basic />)
      await pick(BANANAS)
      unmount()

      for (const key of ['ArrowDown', 'Escape', 'Enter']) {
        expect(dispatchKey(document.body, key)).toBe(true)
      }
    })

    it('works when remounted: a Root removed and added again picks up and moves', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Toggled rootProps={{ onValueChange }} />)
      await user.click(byTestId('toggle'))
      expect(screen.queryByTestId('root')).toBe(null)
      await user.click(byTestId('toggle'))

      await focus(handle(BANANAS))
      await altKey('ArrowDown')
      await settle()

      expect(values(onValueChange)).toEqual([BANANAS_DOWN])
    })

    it('moves the remaining Items after the app removed one', async () => {
      const app = remote<{ set(value: readonly unknown[]): void }>()
      await render(<Controlled remote={app} />)
      await setValueByApp(app, [APPLES, CHERRIES, DATES, ELDERBERRIES])
      await settle()

      await focus(handle(CHERRIES))
      await altKey('ArrowDown')
      await settle()

      expect(order()).toEqual([APPLES, DATES, CHERRIES, ELDERBERRIES])
    })
  })
})

describe.skipIf(!ported)('<SortableList /> in a layout', () => {
  const { render } = createRenderer()
  useFixtureStyles()
  let capture: ReturnType<typeof stubPointerCapture>

  beforeEach(async () => {
    await resetBrowserPointer()
    capture = stubPointerCapture()
  })

  afterEach(() => {
    capture.restore()
    vi.useRealTimers()
    if (document.scrollingElement) {
      document.scrollingElement.scrollTop = 0
    }
  })

  describe('pointer', () => {
    it.skipIf(isJSDOM)(
      'starts nothing for a mouse press on a Handle moved 4 px, and a drag at 5 px',
      async () => {
        const onValueChange = vi.fn()
        await render(<Basic rootProps={{ onValueChange }} />)

        const gesture = await press(handle(BANANAS))
        await gesture.move(0, 4)
        expect(root()).not.toHaveAttribute('data-sorting')
        expect(item(BANANAS)).not.toHaveAttribute('data-dragging')
        expect(shiftedNames()).toEqual([])

        await gesture.move(0, 5)
        expect(root()).toHaveAttribute('data-sorting')
        expect(list()).toHaveAttribute('data-sorting')
        expect(item(BANANAS)).toHaveAttribute('data-dragging')
        expect(handle(BANANAS)).toHaveAttribute('data-dragging')
        expect(capture.setPointerCapture).toHaveBeenCalled()
        await gesture.release()

        expect(onValueChange).not.toHaveBeenCalled()
      },
    )

    it.skipIf(isJSDOM)(
      'moves the Item with the pointer on the list’s axis and shifts the Items it passes by its extent plus the gap',
      async () => {
        await render(<Basic />)
        const delta = Math.round(PITCH * 2.2)

        const gesture = await press(handle(BANANAS))
        await gesture.move(0, delta)

        expect(shift(BANANAS).y).toBeCloseTo(delta, 0)
        expect(shift(BANANAS).x).toBe(0)
        expect(shift(CHERRIES)).toEqual({ x: 0, y: -(ITEM_SIZE + GAP) })
        expect(shift(DATES)).toEqual({ x: 0, y: -(ITEM_SIZE + GAP) })
        expect(shift(APPLES)).toEqual({ x: 0, y: 0 })
        expect(shift(ELDERBERRIES)).toEqual({ x: 0, y: 0 })
        expect(order()).toEqual(FRUITS)
        expect(item(BANANAS).getBoundingClientRect().top).toBeCloseTo(
          item(APPLES).getBoundingClientRect().top + PITCH + delta,
          0,
        )
        await gesture.cancel()
      },
    )

    it.skipIf(isJSDOM)('commits once at release with drag, announcing “dropped”', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ onValueChange }} />)

      const gesture = await press(handle(BANANAS))
      await gesture.move(0, Math.round(PITCH * 2.2))
      expect(onValueChange).not.toHaveBeenCalled()
      await gesture.release()
      await settle()

      expect(values(onValueChange)).toEqual([DROPPED_BANANAS_AT_4])
      expect(reasons(onValueChange)).toEqual(['drag'])
      expect(details(onValueChange)).toMatchObject({ item: BANANAS, from: 1, to: 3 })
      expect(details(onValueChange).event.type).toBe('pointerup')
      expect(announced()).toBe(dropped(BANANAS, 4))
      expect(order()).toEqual(DROPPED_BANANAS_AT_4)
      expect(root()).not.toHaveAttribute('data-sorting')
      expect(shiftedNames()).toEqual([])
    })

    it.skipIf(isJSDOM)(
      'commits nothing and announces nothing for a release where it started',
      async () => {
        const onValueChange = vi.fn()
        await render(<Basic rootProps={{ onValueChange }} />)

        const gesture = await press(handle(BANANAS))
        await gesture.move(0, 12)
        expect(root()).toHaveAttribute('data-sorting')
        await gesture.release()
        await settle()

        expect(onValueChange).not.toHaveBeenCalled()
        expect(announced()).toBe('')
        expect(root()).not.toHaveAttribute('data-sorting')
      },
    )

    it.skipIf(isJSDOM)('moves no focus during or after a drag', async () => {
      await render(<Basic />)
      await focus(byTestId('before'))

      const gesture = await press(handle(BANANAS))
      await gesture.move(0, 60)
      expect(document.activeElement).toBe(byTestId('before'))
      await gesture.release()
      await settle()

      expect(document.activeElement).toBe(byTestId('before'))
    })

    it.skipIf(isJSDOM)('projects a horizontal list on the inline axis only', async () => {
      const onValueChange = vi.fn()
      await render(<Horizontal rootProps={{ onValueChange }} />)
      const delta = Math.round(COLUMN_PITCH * 2.2)

      const gesture = await press(handle(BANANAS))
      await gesture.move(delta, 30)

      expect(shift(BANANAS).x).toBeCloseTo(delta, 0)
      expect(shift(BANANAS).y).toBe(0)
      expect(shift(CHERRIES)).toEqual({ x: -COLUMN_PITCH, y: 0 })
      expect(shift(DATES)).toEqual({ x: -COLUMN_PITCH, y: 0 })
      await gesture.release()
      await settle()

      expect(values(onValueChange)).toEqual([DROPPED_BANANAS_AT_4])
    })

    it.skipIf(isJSDOM)('reverses the inline axis in a rtl list: left is later', async () => {
      const onValueChange = vi.fn()
      await render(<Rtl rootProps={{ onValueChange }} />)
      const delta = Math.round(COLUMN_PITCH * 2.2)

      const gesture = await press(handle(BANANAS))
      await gesture.move(-delta, 0)

      expect(shift(BANANAS).x).toBeCloseTo(-delta, 0)
      expect(shift(CHERRIES)).toEqual({ x: COLUMN_PITCH, y: 0 })
      expect(shift(DATES)).toEqual({ x: COLUMN_PITCH, y: 0 })
      await gesture.release()
      await settle()

      expect(values(onValueChange)).toEqual([DROPPED_BANANAS_AT_4])
      expect(details(onValueChange)).toMatchObject({ from: 1, to: 3 })
    })

    it.skipIf(isJSDOM)(
      'projects a grid to the nearest slot, on both axes, and shifts slot to slot',
      async () => {
        const onValueChange = vi.fn()
        await render(<Grid rootProps={{ onValueChange }} />)
        const start = centreOf(handle(APPLES))
        const target = centreOf(item(ELDERBERRIES))

        const gesture = await press(handle(APPLES))
        await gesture.move(target.clientX - start.clientX, target.clientY - start.clientY)

        expect(shift(APPLES).x).toBeCloseTo(target.clientX - start.clientX, 0)
        expect(shift(APPLES).y).toBeCloseTo(target.clientY - start.clientY, 0)
        expect(shift(BANANAS)).toEqual({ x: -COLUMN_PITCH, y: 0 })
        expect(shift(CHERRIES)).toEqual({ x: -COLUMN_PITCH, y: 0 })
        expect(shift(DATES)).toEqual({ x: 2 * COLUMN_PITCH, y: -PITCH })
        expect(shift(ELDERBERRIES)).toEqual({ x: -COLUMN_PITCH, y: 0 })
        expect(shift(FIGS)).toEqual({ x: 0, y: 0 })
        await gesture.release()
        await settle()

        expect(details(onValueChange)).toMatchObject({ item: APPLES, from: 0, to: 4 })
        expect(order().indexOf(APPLES)).toBe(4)
      },
    )

    it.skipIf(isJSDOM)(
      'moves a 90 px item past a 50 px one with the shift of its own extent plus the gap',
      async () => {
        const onValueChange = vi.fn()
        await render(<Variable rootProps={{ onValueChange }} />)

        const gesture = await press(handle(BANANAS))
        await gesture.move(0, 100)

        expect(shift(CHERRIES).y).toBe(-(VARIABLE_HEIGHTS[1] + GAP))
        expect(shift(APPLES).y).toBe(0)
        expect(shift(DATES).y).toBe(0)
        await gesture.release()
        await settle()

        expect(details(onValueChange)).toMatchObject({ item: BANANAS, from: 1, to: 2 })
      },
    )

    it.skipIf(isJSDOM)(
      'moves a 30 px item past a 90 px one with the shift of its own extent plus the gap',
      async () => {
        const onValueChange = vi.fn()
        await render(<Variable rootProps={{ onValueChange }} />)

        const gesture = await press(handle(APPLES))
        await gesture.move(0, 100)

        expect(shift(BANANAS).y).toBe(-(VARIABLE_HEIGHTS[0] + GAP))
        expect(shift(CHERRIES).y).toBe(0)
        await gesture.release()
        await settle()

        expect(details(onValueChange)).toMatchObject({ item: APPLES, from: 0, to: 1 })
      },
    )

    it.skipIf(isJSDOM)(
      'restores on Escape during a drag: prevented, nothing committed, the preview gone at once',
      async () => {
        const onValueChange = vi.fn()
        await render(<Basic rootProps={{ onValueChange }} />)

        const gesture = await press(handle(BANANAS))
        await gesture.move(0, 110)
        expect(shiftedNames()).not.toEqual([])
        const notPrevented = dispatchKey(document.body, 'Escape')

        expect(notPrevented).toBe(false)
        expect(shiftedNames()).toEqual([])
        expect(root()).not.toHaveAttribute('data-sorting')
        expect(item(BANANAS)).not.toHaveAttribute('data-dragging')
        await gesture.release()
        await settle()

        expect(onValueChange).not.toHaveBeenCalled()
        expect(announced()).toBe(canceled(BANANAS, 2))
      },
    )

    it.skipIf(isJSDOM)('cancels on pointercancel', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ onValueChange }} />)

      const gesture = await press(handle(BANANAS))
      await gesture.move(0, 110)
      expect(root()).toHaveAttribute('data-sorting')
      await gesture.cancel()
      await settle()

      expect(root()).not.toHaveAttribute('data-sorting')
      expect(shiftedNames()).toEqual([])
      expect(onValueChange).not.toHaveBeenCalled()
      expect(order()).toEqual(FRUITS)
    })

    it.skipIf(isJSDOM)('cancels on lostpointercapture', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ onValueChange }} />)

      const gesture = await press(handle(BANANAS))
      await gesture.move(0, 110)
      await act(async () => {
        fireEvent(
          handle(BANANAS),
          new PointerEvent('lostpointercapture', { bubbles: true, pointerId: 1 }),
        )
      })
      await settle()

      expect(root()).not.toHaveAttribute('data-sorting')
      expect(shiftedNames()).toEqual([])
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it.skipIf(isJSDOM)('ignores a second pointer during a gesture', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ onValueChange }} />)

      const first = await press(handle(BANANAS))
      await first.move(0, 20)
      const second = await press(handle(CHERRIES), { ...TOUCH, pointerId: 12 })
      await second.move(0, 40)

      expect(item(CHERRIES)).not.toHaveAttribute('data-dragging')
      expect(item(BANANAS)).toHaveAttribute('data-dragging')
      await second.release()
      expect(item(BANANAS)).toHaveAttribute('data-dragging')
      await first.release()
      await settle()

      expect(onValueChange).not.toHaveBeenCalled()
    })

    it.skipIf(isJSDOM)('ignores a press on another Root’s Handle during a gesture', async () => {
      await render(<Two />)

      const first = await press(handle(BANANAS))
      await first.move(0, 20)
      const second = await press(handle(BANANAS, '-2'), { ...MOUSE, pointerId: 3 })
      await second.move(0, 40)

      expect(root()).toHaveAttribute('data-sorting')
      expect(root('-2')).not.toHaveAttribute('data-sorting')
      await second.cancel()
      await first.cancel()
    })

    it.skipIf(isJSDOM)('ignores a press that is not the primary button', async () => {
      await render(<Basic />)

      const gesture = await press(handle(BANANAS), { ...MOUSE, button: 2 })
      await gesture.move(0, 30)

      expect(root()).not.toHaveAttribute('data-sorting')
      await gesture.release()
    })

    it.skipIf(isJSDOM)(
      'drops at the last projected place when the pointer is released outside the List',
      async () => {
        const onValueChange = vi.fn()
        await render(<Basic rootProps={{ onValueChange }} />)

        const gesture = await press(handle(BANANAS))
        await gesture.move(-400, Math.round(PITCH * 2.2))
        await gesture.release()
        await settle()

        expect(details(onValueChange)).toMatchObject({ item: BANANAS, from: 1, to: 3 })
        expect(shift(BANANAS).x).toBe(0)
      },
    )

    it.skipIf(isJSDOM)('prevents text selection during a gesture only', async () => {
      await render(<Basic />)
      const selectStart = selectStartOnApples
      expect(selectStart()).toBe(true)

      const gesture = await press(handle(BANANAS))
      await gesture.move(0, 20)
      expect(selectStart()).toBe(false)
      await gesture.release()

      expect(selectStart()).toBe(true)
    })

    it.skipIf(isJSDOM)('does not grab on the click that follows a drag', async () => {
      await render(<Basic />)

      const gesture = await press(handle(BANANAS))
      await gesture.move(0, 30)
      await gesture.release()
      await perform(() => fireEvent.click(handle(BANANAS)))

      expect(pressed(BANANAS)).toBe('false')
      expect(announced()).toBe('')
    })

    it.skipIf(isJSDOM)(
      'grabs on a press and release within 5 px and the click after it',
      async () => {
        await render(<Basic />)

        const gesture = await press(handle(BANANAS))
        await gesture.move(0, 3)
        await gesture.release()
        await perform(() => fireEvent.click(handle(BANANAS)))

        expect(pressed(BANANAS)).toBe('true')
        expect(announced()).toBe(pickedUp(BANANAS, 2))
      },
    )

    it.skipIf(isJSDOM)('does not start a drag from an Item’s text by default', async () => {
      await render(<Basic />)

      const gesture = await press(text(BANANAS))
      await gesture.move(0, 30)

      expect(root()).not.toHaveAttribute('data-sorting')
      await gesture.release()
    })

    it.skipIf(isJSDOM)(
      'starts a drag from an Item’s text with dragActivator="item", and from its Handle',
      async () => {
        const onValueChange = vi.fn()
        await render(<ItemActivator rootProps={{ onValueChange }} />)

        const gesture = await press(text(BANANAS))
        await gesture.move(0, 30)
        expect(root()).toHaveAttribute('data-sorting')
        expect(item(BANANAS)).toHaveAttribute('data-dragging')
        await gesture.cancel()
        await settle()

        const fromHandle = await press(handle(BANANAS))
        await fromHandle.move(0, 30)
        expect(item(BANANAS)).toHaveAttribute('data-dragging')
        await fromHandle.cancel()
      },
    )

    it.skipIf(isJSDOM).each([
      { name: 'an input', kind: 'input' },
      { name: 'a textarea', kind: 'textarea' },
      { name: 'a select', kind: 'select' },
      { name: 'a link', kind: 'link' },
      { name: 'a label', kind: 'label' },
      { name: 'a button', kind: 'button' },
      { name: 'an editable element', kind: 'editable' },
      { name: 'an element with data-sortable-list-ignore', kind: 'ignored' },
    ])('never starts a drag from a press on $name', async ({ kind }) => {
      await render(<ItemActivator />)

      const gesture = await press(control(kind, BANANAS))
      await gesture.move(0, 30)

      expect(root()).not.toHaveAttribute('data-sorting')
      expect(item(BANANAS)).not.toHaveAttribute('data-dragging')
      await gesture.release()
    })

    it.skipIf(isJSDOM)('never starts a drag from a press on a MoveButton', async () => {
      await render(<ItemActivator />)

      const gesture = await press(move(BANANAS, 'next'))
      await gesture.move(0, 30)

      expect(root()).not.toHaveAttribute('data-sorting')
      await gesture.release()
    })

    it.skipIf(isJSDOM)(
      'does not start a drag from a disabled Item, by Handle or by body',
      async () => {
        await render(
          <ItemActivator itemProps={(name) => (name === BANANAS ? { disabled: true } : {})} />,
        )

        const fromText = await press(text(BANANAS))
        await fromText.move(0, 30)
        expect(root()).not.toHaveAttribute('data-sorting')
        await fromText.release()

        const fromHandle = await press(handle(BANANAS))
        await fromHandle.move(0, 30)
        expect(root()).not.toHaveAttribute('data-sorting')
        await fromHandle.release()
      },
    )

    it.each(['disabled', 'readOnly'])('cancels a drag when %s becomes true', async (flag) => {
      const onValueChange = vi.fn()
      const { setProps } = await render(
        <Basic staticOrder="forward" rootProps={{ onValueChange }} />,
      )
      const gesture = await press(handle(BANANAS))
      await gesture.move(0, Math.round(PITCH * 2.2))
      expect(root()).toHaveAttribute('data-sorting')
      await setProps({ rootProps: { onValueChange, [flag]: true } })
      await gesture.release()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it.skipIf(isJSDOM)('does not start a drag when the Root is disabled or read-only', async () => {
      const onValueChange = vi.fn()
      for (const Fixture of [Disabled, ReadOnly]) {
        const mounted = await render(<Fixture rootProps={{ onValueChange }} />)
        const gesture = await press(handle(BANANAS))
        await gesture.move(0, 30)
        expect(root()).not.toHaveAttribute('data-sorting')
        await gesture.release()
        mounted.unmount()
      }

      expect(onValueChange).not.toHaveBeenCalled()
    })

    it.skipIf(isJSDOM)(
      'keeps the last allowed place when the pointer passes a refused one',
      async () => {
        const onValueChange = vi.fn()
        await render(
          <Basic rootProps={{ onValueChange, canMove: ({ to }: { to: number }) => to !== 3 }} />,
        )

        const gesture = await press(handle(BANANAS))
        await gesture.move(0, Math.round(PITCH * 2.2))
        expect(shift(CHERRIES)).toEqual({ x: 0, y: -PITCH })
        expect(shift(DATES)).toEqual({ x: 0, y: 0 })
        await gesture.release()
        await settle()

        expect(details(onValueChange)).toMatchObject({ item: BANANAS, from: 1, to: 2 })
      },
    )

    it.skipIf(isJSDOM)('refuses every place of a Locked list above the pinned item', async () => {
      const onValueChange = vi.fn()
      await render(<Locked rootProps={{ onValueChange }} />)

      const gesture = await press(handle(CHERRIES))
      await gesture.move(0, -Math.round(PITCH * 2.2))
      await gesture.release()
      await settle()

      expect(details(onValueChange)).toMatchObject({ item: CHERRIES, from: 2, to: 1 })
    })
  })

  describe('touch', () => {
    it.skipIf(isJSDOM).each([TOUCH, { ...TOUCH, pointerType: 'pen', pointerId: 9 }])(
      'starts a drag from a Handle after 5 px with no hold ($pointerType)',
      async (pointer) => {
        await render(<Basic />)

        const gesture = await press(handle(BANANAS), pointer)
        await gesture.move(0, 6)

        expect(item(BANANAS)).toHaveAttribute('data-dragging')
        expect(root()).toHaveAttribute('data-sorting')
        await gesture.cancel()
      },
    )

    it.skipIf(isJSDOM)(
      'does not start a drag from an Item body moved 10 px within the hold, and leaves scrolling to the page',
      async () => {
        const onValueChange = vi.fn()
        await render(<ItemActivator rootProps={{ onValueChange }} />)

        const gesture = await press(text(BANANAS), TOUCH)
        await realWait(100)
        await gesture.move(0, 10)
        expect(root()).not.toHaveAttribute('data-sorting')
        expect(touchMove(text(BANANAS))).toBe(true)
        await realWait(300)
        await gesture.move(0, 60)
        expect(root()).not.toHaveAttribute('data-sorting')
        await gesture.release()

        expect(onValueChange).not.toHaveBeenCalled()
      },
    )

    it.skipIf(isJSDOM)(
      'drags from an Item body after the 250 ms hold and stops the page from scrolling',
      async () => {
        const onValueChange = vi.fn()
        await render(<ItemActivator rootProps={{ onValueChange }} />)

        const gesture = await press(text(BANANAS), TOUCH)
        await realWait(300)
        await gesture.move(0, 6)
        expect(item(BANANAS)).toHaveAttribute('data-dragging')
        expect(touchMove(text(BANANAS))).toBe(false)
        await gesture.move(0, 150)
        await gesture.release()
        await settle()

        expect(reasons(onValueChange)).toEqual(['drag'])
        expect(details(onValueChange).item).toBe(BANANAS)
      },
    )

    it.skipIf(isJSDOM)('takes longPressDelay as the hold', async () => {
      await render(<ItemActivator rootProps={{ longPressDelay: 600 }} />)

      const early = await press(text(BANANAS), TOUCH)
      await realWait(350)
      await early.move(0, 6)
      expect(root()).not.toHaveAttribute('data-sorting')
      await early.cancel()

      const late = await press(text(CHERRIES), TOUCH)
      await realWait(700)
      await late.move(0, 6)
      expect(item(CHERRIES)).toHaveAttribute('data-dragging')
      await late.cancel()
    })

    it.skipIf(isJSDOM)(
      'never starts a drag from a press on an input of an Item, held or not',
      async () => {
        await render(<ItemActivator />)

        const gesture = await press(control('input', BANANAS), TOUCH)
        await realWait(300)
        await gesture.move(0, 30)

        expect(root()).not.toHaveAttribute('data-sorting')
        await gesture.release()
      },
    )

    it.skipIf(isJSDOM)('grabs on a touch tap on the Handle', async () => {
      await render(<Basic />)

      const gesture = await press(handle(BANANAS), TOUCH)
      await realWait(30)
      await gesture.release()
      await perform(() => fireEvent.click(handle(BANANAS)))

      expect(pressed(BANANAS)).toBe('true')
    })
  })

  describe('preview variables', () => {
    it.skipIf(isJSDOM)(
      'sets the variables on the moving and the displaced Items during a keyboard grab and removes them at the drop',
      async () => {
        await render(<Basic />)
        expect(shiftedNames()).toEqual([])
        await pick(BANANAS)

        await pressKey('ArrowDown')

        expect(shift(BANANAS)).toEqual({ x: 0, y: PITCH })
        expect(shift(CHERRIES)).toEqual({ x: 0, y: -PITCH })
        expect(shift(APPLES)).toEqual({ x: 0, y: 0 })
        expect(order()).toEqual(FRUITS)

        await pressKey('ArrowUp')
        expect(shift(BANANAS)).toEqual({ x: 0, y: 0 })
        expect(shift(CHERRIES)).toEqual({ x: 0, y: 0 })

        await pressKey('End')
        expect(shift(BANANAS).y).toBe(3 * PITCH)
        await pressKey('Enter')
        await settle()

        expect(shiftedNames()).toEqual([])
      },
    )

    it.skipIf(isJSDOM)('moves a horizontal list’s Items on x only in a keyboard grab', async () => {
      await render(<Horizontal />)
      await pick(BANANAS)

      await pressKey('ArrowRight')

      expect(shift(BANANAS)).toEqual({ x: COLUMN_PITCH, y: 0 })
      expect(shift(CHERRIES)).toEqual({ x: -COLUMN_PITCH, y: 0 })
      await pressKey('Escape')
    })

    it.skipIf(isJSDOM)(
      'measures the grid’s row length: Down moves a row, Up moves back',
      async () => {
        const onValueChange = vi.fn()
        await render(<Grid rootProps={{ onValueChange }} />)
        await pick(BANANAS)

        await pressKey('ArrowDown')
        expect(shift(BANANAS)).toEqual({ x: 0, y: PITCH })
        expect(shift(DATES)).toEqual({ x: 2 * COLUMN_PITCH, y: -PITCH })
        expect(shift(FIGS)).toEqual({ x: 0, y: 0 })
        await pressKey('Enter')
        await settle()

        expect(details(onValueChange)).toMatchObject({ item: BANANAS, from: 1, to: 4 })
      },
    )

    it.skipIf(isJSDOM)(
      'shifts variable-size Items by the moving Item’s extent plus the gap in a keyboard grab',
      async () => {
        await render(<Variable />)
        await pick(BANANAS)

        await pressKey('ArrowDown')

        expect(shift(CHERRIES).y).toBe(-(VARIABLE_HEIGHTS[1] + GAP))
        await pressKey('Escape')
      },
    )

    it.skipIf(isJSDOM)('does not write the preview variables for a MoveButton move', async () => {
      const { user } = await render(<Basic />)

      await user.click(move(BANANAS, 'next'))

      expect(shiftedNames()).toEqual([])
    })
  })

  describe('auto-scroll', () => {
    it.skipIf(isJSDOM)(
      'scrolls the List’s box while a drag is held at its bottom edge, and the projection follows',
      async () => {
        const onValueChange = vi.fn()
        await render(<Scroll rootProps={{ onValueChange }} />)
        const box = list()
        expect(box.scrollTop).toBe(0)

        const toBottom =
          box.getBoundingClientRect().bottom - 4 - centreOf(handle('Fruit 1')).clientY
        const gesture = await press(handle('Fruit 1'))
        await gesture.move(0, toBottom)
        await until(() => box.scrollTop > 3 * PITCH, 120)
        await gesture.move(0, toBottom + 1)

        expect(box.scrollTop).toBeGreaterThan(3 * PITCH)
        await gesture.release()
        await settle()

        expect(details(onValueChange).item).toBe('Fruit 1')
        expect(details(onValueChange).to).toBeGreaterThan(4)
      },
    )

    it.skipIf(isJSDOM)(
      'scrolls the page when the List has no scroll container of its own',
      async () => {
        await render(<Page />)
        const scroller = document.scrollingElement as Element
        expect(scroller.scrollTop).toBe(0)

        const gesture = await press(handle('Fruit 1'))
        const bottom = window.innerHeight - 4
        await gesture.move(0, bottom - centreOf(handle('Fruit 1')).clientY)
        await until(() => scroller.scrollTop > 30, 120)

        expect(scroller.scrollTop).toBeGreaterThan(30)
        await gesture.cancel()
      },
    )

    it.skipIf(isJSDOM)('stops scrolling at once after the release', async () => {
      await render(<Scroll />)
      const box = list()

      const gesture = await press(handle('Fruit 1'))
      const bottom = box.getBoundingClientRect().bottom - 4
      await gesture.move(0, bottom - centreOf(handle('Fruit 1')).clientY)
      await until(() => box.scrollTop > 30, 120)
      await gesture.release()
      await settle()
      const stopped = box.scrollTop
      await realWait(200)

      expect(box.scrollTop).toBe(stopped)
    })

    it.skipIf(isJSDOM)(
      'scrolls a List’s box so the moving Item’s box is inside after a keyboard grab steps past its bottom',
      async () => {
        await render(<Scroll />)
        const box = list()
        await pick('Fruit 4')

        await pressKey('End')
        await settle()

        expect(box.scrollTop).toBeGreaterThan(0)
        const moving = item('Fruit 4').getBoundingClientRect()
        const inside = box.getBoundingClientRect()
        expect(moving.bottom).toBeLessThanOrEqual(inside.bottom + 1)
        expect(moving.top).toBeGreaterThanOrEqual(inside.top - 1)
        await pressKey('Escape')
      },
    )

    it.skipIf(isJSDOM)(
      'brings the moved Item into view after direct moves past the box’s bottom',
      async () => {
        await render(<Scroll />)
        const box = list()
        await focus(handle('Fruit 4'))

        for (let index = 0; index < 3; index += 1) {
          await altKey('ArrowDown')
          await settle()
        }

        expect(place('Fruit 4')).toBe(6)
        expect(box.scrollTop).toBeGreaterThan(0)
        const box4 = item('Fruit 4').getBoundingClientRect()
        const inside = box.getBoundingClientRect()
        expect(box4.bottom).toBeLessThanOrEqual(inside.bottom + 1)
        expect(box4.top).toBeGreaterThanOrEqual(inside.top - 1)
      },
    )
  })

  describe('drop', () => {
    it.skipIf(isJSDOM)(
      'shows no preview variable in the frame where the DOM shows the new order',
      async () => {
        await render(<Controlled />)
        const observed = observeOrder()

        const gesture = await press(handle(BANANAS))
        await gesture.move(0, Math.round(PITCH * 2.2))
        await gesture.release()
        await settle()
        observed.stop()

        expect(observed.seen.length).toBeGreaterThan(0)
        for (const entry of observed.seen) {
          expect(entry.order).toEqual(DROPPED_BANANAS_AT_4)
          expect(entry.shifted).toEqual([])
        }
        expect(order()).toEqual(DROPPED_BANANAS_AT_4)
      },
    )

    it.skipIf(isJSDOM)(
      'clears the variables on the next frame and keeps the old order when onValueChange cancels',
      async () => {
        const onValueChange = vi.fn((_value: unknown, eventDetails: any) => eventDetails.cancel())
        await render(<Controlled onValueChange={onValueChange} />)

        const gesture = await press(handle(BANANAS))
        await gesture.move(0, Math.round(PITCH * 2.2))
        expect(shiftedNames()).not.toEqual([])
        await gesture.release()
        await settle()

        expect(onValueChange).toHaveBeenCalledTimes(1)
        expect(shiftedNames()).toEqual([])
        expect(root()).not.toHaveAttribute('data-sorting')
        expect(order()).toEqual(FRUITS)
      },
    )

    it.skipIf(isJSDOM)('clears the variables at once on a cancel', async () => {
      await render(<Basic />)
      await pick(BANANAS)
      await pressKey('ArrowDown')
      expect(shiftedNames()).not.toEqual([])

      await pressKey('Escape')

      expect(shiftedNames()).toEqual([])
    })
  })
})
