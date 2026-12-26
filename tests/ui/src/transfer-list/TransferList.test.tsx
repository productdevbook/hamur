import { composingKey } from '../neutral/composingKey'
import * as React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRenderer, isJSDOM, resetBrowserPointer } from '#test-utils'
import { act, fireEvent, screen, within } from '@mui/internal-test-utils'
import {
  Basic,
  Chosen,
  Controlled,
  Disabled,
  Draggable,
  FRONT,
  Filtered,
  HITCH,
  ITEMS,
  InForm,
  LEATHER,
  MANY,
  NoActions,
  Objects,
  RACK,
  REAR,
  ReadOnly,
  Reorderable,
  Required,
  Rtl,
  SUNROOF,
  Toggled,
  Two,
  Unnamed,
  Virtualized,
  WithDisabled,
  action,
  afterTasks,
  announced,
  byTestId,
  createEntriesSpy,
  details,
  dragItem,
  dragOver,
  drop,
  empty,
  entries,
  filter,
  focus,
  form,
  hiddenValues,
  isFrontDisabled,
  label,
  list,
  objectOf,
  option,
  optionsIn,
  ported,
  pressWith,
  queryEmpty,
  queryOption,
  reasons,
  recordCaptureKeydown,
  recordMutations,
  resetForm,
  root,
  selectedIn,
  settle,
  shown,
  sidePart,
  startDrag,
  status,
  tick,
  typeQuery,
  useWarningClock,
  values,
} from './fixtures'

const GROUP_NAME = /^(?=[^]*TransferList\.Root)(?=[^]*accessible name)/
const LIST_NAME = 'Base UI: A Listbox has no accessible name.'
const FILTER_NAME = /^(?=[^]*TransferList\.Filter)(?=[^]*accessible name)/
const NO_ACTION = /^(?=[^]*TransferList\.Root)(?=[^]*TransferList\.Action)(?![^]*accessible name)/
const SECOND_SOURCE = /^(?=[^]*TransferList\.Source)(?=[^]*more than one)/i
const ITEM_SIDE = /^(?=[^]*TransferList\.Item)(?=[^]*\bside\b)(?=[^]*Leather seats)/
const VALUE_NOT_IN_ITEMS = /^(?=[^]*TransferList\.Root)(?=[^]*\bitems\b)(?=[^]*Moon roof)/
const EQUAL_ITEMS = /^(?=[^]*TransferList\.Root)(?=[^]*\bequal\b)(?=[^]*Sunroof)/i
const UNHANDLED_VALUE = /^(?=[^]*TransferList\.Root)(?=[^]*onValueChange)(?=[^]*readOnly)/
const UNHANDLED_SELECTION = /^(?=[^]*TransferList\.List)(?=[^]*onSelectionChange)/

const ACTIONS = ['moveToTarget', 'moveAllToTarget', 'moveToSource', 'moveAllToSource']

async function flushWarnings() {
  await tick(50)
}

function expectApplies(name: string) {
  expect(action(name).getAttribute('aria-disabled')).not.toBe('true')
  expect(action(name)).not.toHaveAttribute('data-disabled')
}

function expectActionDisabled(name: string) {
  expect(action(name)).toHaveAttribute('aria-disabled', 'true')
  expect(action(name)).toHaveAttribute('data-disabled')
  expect(action(name)).not.toHaveAttribute('disabled')
}

const sourceParts = () => [sidePart('source'), label('source'), filter('source'), list('source')]

function expectResetDefaults() {
  expect(shown('target')).toEqual([RACK])
  expect(filter('source').value).toBe('seat')
  expect(shown('source')).toEqual([LEATHER, FRONT, REAR])
  expect(selectedIn('source')).toEqual([LEATHER])
  expect(hiddenValues()).toEqual([RACK])
  expect(entries(form())).toEqual([RACK])
}

describe.skipIf(!ported)('<TransferList />', () => {
  const { render, renderToString } = createRenderer()
  const cleanups: Array<() => void> = []

  beforeEach(async () => {
    await resetBrowserPointer()
  })

  afterEach(() => {
    while (cleanups.length > 0) {
      cleanups.pop()!()
    }
  })

  const outsideForm = () => {
    const element = document.createElement('form')
    element.id = 'outside-form'
    document.body.appendChild(element)
    cleanups.push(() => element.remove())
    return element
  }

  describe('markup', () => {
    it('renders the Root as role="group" named "Upgrades" by the Field label', async () => {
      await render(<Basic />)

      expect(root().tagName).toBe('DIV')
      expect(root()).toHaveAttribute('role', 'group')
      expect(root().getAttribute('aria-labelledby')).toContain(byTestId('field-label').id)
      expect(screen.getByRole('group', { name: 'Upgrades' })).toBe(root())
    })

    it('renders two multiselectable listboxes named "Available" and "Chosen" by their Labels', async () => {
      await render(<Chosen />)

      for (const which of ['source', 'target'] as const) {
        expect(list(which)).toHaveAttribute('role', 'listbox')
        expect(list(which)).toHaveAttribute('aria-multiselectable', 'true')
        expect(list(which)).toHaveAttribute('aria-labelledby', label(which).id)
        expect(label(which).tagName).toBe('DIV')
        expect(label(which)).not.toHaveAttribute('aria-hidden')
      }
      expect(screen.getByRole('listbox', { name: 'Available' })).toBe(list('source'))
      expect(screen.getByRole('listbox', { name: 'Chosen' })).toBe(list('target'))
    })

    it('gives every option aria-selected="false"', async () => {
      await render(<Chosen />)

      const options = screen.getAllByRole('option')
      expect(options).toHaveLength(6)
      for (const element of options) {
        expect(element).toHaveAttribute('aria-selected', 'false')
      }
      expect(shown('source')).toEqual([LEATHER, FRONT, REAR, HITCH])
      expect(shown('target')).toEqual([RACK, SUNROOF])
    })

    it('renders each Action as type="button", aria-disabled while it does not apply and nothing is selected', async () => {
      await render(<Basic />)

      for (const name of ACTIONS) {
        expect(action(name).tagName).toBe('BUTTON')
        expect(action(name)).toHaveAttribute('type', 'button')
        expect(action(name)).not.toHaveAttribute('disabled')
        expect(action(name)).toHaveAttribute('data-action', name)
      }
      expectActionDisabled('moveToTarget')
      expectActionDisabled('moveToSource')
      expectActionDisabled('moveAllToSource')
      expectApplies('moveAllToTarget')
    })

    it('sets aria-keyshortcuts on the move, move back and reorder Actions and none on the move-all pair', async () => {
      await render(<Reorderable />)

      expect(action('moveToTarget')).toHaveAttribute('aria-keyshortcuts', 'Enter')
      expect(action('moveToSource')).toHaveAttribute('aria-keyshortcuts', 'Enter Delete Backspace')
      expect(action('moveUp')).toHaveAttribute('aria-keyshortcuts', 'Alt+ArrowUp')
      expect(action('moveDown')).toHaveAttribute('aria-keyshortcuts', 'Alt+ArrowDown')
      expect(action('moveAllToTarget')).not.toHaveAttribute('aria-keyshortcuts')
      expect(action('moveAllToSource')).not.toHaveAttribute('aria-keyshortcuts')
    })

    it('gives the empty chosen List tabindex="0", aria-describedby its Empty and data-empty, and the Empty no role', async () => {
      await render(<Basic />)

      expect(empty('target').id).not.toBe('')
      expect(empty('target')).toHaveTextContent('No items chosen')
      expect(empty('target')).not.toHaveAttribute('role')
      expect(empty('target')).toHaveAttribute('data-side', 'target')
      expect(list('target')).toHaveAttribute('tabindex', '0')
      expect(list('target')).toHaveAttribute('aria-describedby', empty('target').id)
      expect(list('target')).toHaveAttribute('data-empty')
      expect(list('source')).not.toHaveAttribute('data-empty')
      expect(queryEmpty('source')).toBe(null)
    })

    it('renders an empty role="status" region as the Root’s last child', async () => {
      await render(<Basic />)

      expect(status()).toHaveAttribute('role', 'status')
      expect(status()).toHaveAttribute('aria-live', 'polite')
      expect(status()).toHaveAttribute('aria-atomic', 'true')
      expect(status()).toHaveTextContent('')
    })

    it('puts aria-required on the chosen List of Required and not on the group', async () => {
      await render(<Required />)

      expect(list('target')).toHaveAttribute('aria-required', 'true')
      expect(list('source')).not.toHaveAttribute('aria-required')
      expect(root()).not.toHaveAttribute('aria-required')
    })

    it('renders each Filter as type="search" with aria-controls its List and no name', async () => {
      await render(<Filtered />)

      for (const which of ['source', 'target'] as const) {
        expect(filter(which).tagName).toBe('INPUT')
        expect(filter(which)).toHaveAttribute('type', 'search')
        expect(filter(which)).toHaveAttribute('autocomplete', 'off')
        expect(filter(which)).toHaveAttribute('aria-controls', list(which).id)
        expect(list(which).id).not.toBe('')
        expect(filter(which)).not.toHaveAttribute('name')
      }
    })

    it('sets data-side on every part of both sides', async () => {
      await render(<Filtered defaultValue={[SUNROOF]} />)

      for (const which of ['source', 'target'] as const) {
        for (const part of [sidePart(which), label(which), filter(which), list(which)]) {
          expect(part).toHaveAttribute('data-side', which)
        }
        for (const element of optionsIn(which)) {
          expect(element).toHaveAttribute('data-side', which)
        }
      }

      await typeQuery(filter('source'), 'zzz')
      await typeQuery(filter('target'), 'zzz')

      expect(empty('source')).toHaveAttribute('data-side', 'source')
      expect(empty('target')).toHaveAttribute('data-side', 'target')
    })
  })

  describe('selection', () => {
    it('toggles the focused Item with Space', async () => {
      const { user } = await render(<Basic />)
      await focus(option(LEATHER))
      expect(option(LEATHER)).toHaveAttribute('aria-selected', 'false')

      await user.keyboard('[Space]')
      expect(option(LEATHER)).toHaveAttribute('aria-selected', 'true')

      await user.keyboard('[Space]')
      expect(option(LEATHER)).toHaveAttribute('aria-selected', 'false')
    })

    it('extends the selection from the anchor with Shift+ArrowDown', async () => {
      const { user } = await render(<Basic />)
      await user.click(option(LEATHER))
      expect(selectedIn('source')).toEqual([LEATHER])

      await user.keyboard('{Shift>}{ArrowDown}{/Shift}')

      expect(selectedIn('source')).toEqual([LEATHER, FRONT])
      expect(option(FRONT)).toHaveFocus()
    })

    it('toggles an Item on a click', async () => {
      const { user } = await render(<Basic />)
      expect(option(SUNROOF)).toHaveAttribute('aria-selected', 'false')

      await user.click(option(SUNROOF))
      expect(option(SUNROOF)).toHaveAttribute('aria-selected', 'true')

      await user.click(option(SUNROOF))
      expect(option(SUNROOF)).toHaveAttribute('aria-selected', 'false')
    })

    it('selects the range with Shift+click and skips a disabled Item', async () => {
      const { user } = await render(<WithDisabled />)
      await user.click(option(LEATHER))

      await pressWith('Shift', () => user.click(option(RACK)), user)

      expect(selectedIn('source')).toEqual([LEATHER, RACK])
      expect(option(FRONT)).toHaveAttribute('aria-disabled', 'true')
      expect(option(FRONT)).toHaveAttribute('aria-selected', 'false')
    })

    it('selects every enabled Item with Ctrl+A', async () => {
      const { user } = await render(<WithDisabled />)
      await focus(option(LEATHER))
      expect(selectedIn('source')).toEqual([])

      await user.keyboard('{Control>}a{/Control}')

      expect(selectedIn('source')).toEqual([LEATHER, RACK, REAR, SUNROOF, HITCH])
    })

    it('clears the selection with Ctrl+A when every enabled Item is selected', async () => {
      const { user } = await render(<WithDisabled />)
      await focus(option(LEATHER))
      await user.keyboard('{Control>}a{/Control}')
      expect(selectedIn('source')).toHaveLength(5)

      await user.keyboard('{Control>}a{/Control}')

      expect(selectedIn('source')).toEqual([])
    })

    it('leaves the other List’s selection as it was', async () => {
      const { user } = await render(<Chosen />)
      await user.click(option(RACK))
      expect(selectedIn('target')).toEqual([RACK])

      await user.click(option(LEATHER))

      expect(selectedIn('source')).toEqual([LEATHER])
      expect(selectedIn('target')).toEqual([RACK])
    })

    it('does not toggle the focused Item with Enter', async () => {
      const onValueChange = vi.fn((_value: unknown, eventDetails: any) => eventDetails.cancel())
      const onSelectionChange = vi.fn()
      const { user } = await render(
        <Basic rootProps={{ onValueChange }} sourceListProps={{ onSelectionChange }} />,
      )
      await focus(option(LEATHER))
      expect(option(LEATHER)).toHaveAttribute('aria-selected', 'false')

      await user.keyboard('{Enter}')

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(option(LEATHER)).toHaveAttribute('aria-selected', 'false')
      expect(onSelectionChange).not.toHaveBeenCalled()
    })
  })

  describe('keyboard moves', () => {
    it('moves the two selected Items to Chosen with Enter, appended in items order', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Chosen rootProps={{ onValueChange }} />)
      await user.click(option(HITCH))
      await pressWith('Control', () => user.click(option(LEATHER)), user)
      expect(selectedIn('source')).toEqual([LEATHER, HITCH])
      expect(option(LEATHER)).toHaveFocus()

      await user.keyboard('{Enter}')

      expect(shown('target')).toEqual([RACK, SUNROOF, LEATHER, HITCH])
      expect(shown('source')).toEqual([FRONT, REAR])
      expect(values(onValueChange)).toEqual([[RACK, SUNROOF, LEATHER, HITCH]])
      expect(details(onValueChange)).toMatchObject({
        reason: 'keyboard',
        action: 'moveToTarget',
        items: [LEATHER, HITCH],
        from: 'source',
        to: 'target',
      })
    })

    it('moves the focused Item with Enter when nothing is selected', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onValueChange }} />)
      await focus(option(SUNROOF))
      expect(selectedIn('source')).toEqual([])

      await user.keyboard('{Enter}')

      expect(shown('target')).toEqual([SUNROOF])
      expect(shown('source')).not.toContain(SUNROOF)
      expect(details(onValueChange).items).toEqual([SUNROOF])
    })

    it('moves focus to the next remaining Item, else the previous one, else the empty List', async () => {
      const { user } = await render(<Basic items={[LEATHER, SUNROOF, HITCH]} />)
      await focus(option(SUNROOF))

      await user.keyboard('{Enter}')
      expect(option(HITCH)).toHaveFocus()

      await user.keyboard('{Enter}')
      expect(option(LEATHER)).toHaveFocus()

      await user.keyboard('{Enter}')
      expect(shown('source')).toEqual([])
      expect(list('source')).toHaveFocus()
    })

    it('moves an Item back to its items place with Enter in Chosen', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Chosen rootProps={{ onValueChange }} />)
      await focus(option(SUNROOF))
      expect(shown('target')).toEqual([RACK, SUNROOF])

      await user.keyboard('{Enter}')

      expect(shown('source')).toEqual([LEATHER, FRONT, REAR, SUNROOF, HITCH])
      expect(shown('target')).toEqual([RACK])
      expect(details(onValueChange)).toMatchObject({
        reason: 'keyboard',
        action: 'moveToSource',
        items: [SUNROOF],
        from: 'target',
        to: 'source',
      })
    })

    it('moves an Item back with Delete in Chosen and prevents the key', async () => {
      const onValueChange = vi.fn()
      await render(<Chosen rootProps={{ onValueChange }} />)
      await focus(option(RACK))

      expect(await fireEvent.keyDown(option(RACK), { key: 'Delete' })).toBe(false)

      expect(shown('source')).toEqual([LEATHER, FRONT, RACK, REAR, HITCH])
      expect(shown('target')).toEqual([SUNROOF])
      expect(details(onValueChange).action).toBe('moveToSource')
    })

    it('moves an Item back with Backspace in Chosen', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Chosen rootProps={{ onValueChange }} />)
      await focus(option(RACK))

      await user.keyboard('{Backspace}')

      expect(shown('target')).toEqual([SUNROOF])
      expect(shown('source')).toContain(RACK)
      expect(details(onValueChange)).toMatchObject({ action: 'moveToSource', reason: 'keyboard' })
    })

    it('changes nothing and does not prevent Delete in Available', async () => {
      const onValueChange = vi.fn()
      await render(<Chosen rootProps={{ onValueChange }} />)
      await focus(option(LEATHER))

      expect(await fireEvent.keyDown(option(LEATHER), { key: 'Delete' })).toBe(true)

      expect(shown('source')).toEqual([LEATHER, FRONT, REAR, HITCH])
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('moves with Shift+Enter and Ctrl+Enter as with Enter and never toggles', async () => {
      const onValueChange = vi.fn()
      const onSelectionChange = vi.fn()
      const { user } = await render(
        <Basic rootProps={{ onValueChange }} sourceListProps={{ onSelectionChange }} />,
      )
      await focus(option(LEATHER))

      await user.keyboard('{Shift>}{Enter}{/Shift}')
      expect(shown('target')).toEqual([LEATHER])
      expect(option(FRONT)).toHaveFocus()

      await user.keyboard('{Control>}{Enter}{/Control}')
      expect(shown('target')).toEqual([LEATHER, FRONT])
      expect(onValueChange).toHaveBeenCalledTimes(2)
      expect(onSelectionChange).not.toHaveBeenCalled()
      expect(selectedIn('source')).toEqual([])
      expect(selectedIn('target')).toEqual([])
    })

    it('submits nothing with Enter in a form', async () => {
      const onSubmit = vi.fn((event: any) => event.preventDefault())
      const { user } = await render(<InForm onSubmit={onSubmit} />)
      await focus(option(LEATHER))

      await user.keyboard('{Enter}')

      expect(shown('target')).toEqual([LEATHER])
      expect(onSubmit).not.toHaveBeenCalled()
    })

    it('changes nothing with Enter when read-only', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<ReadOnly rootProps={{ onValueChange }} />)
      await focus(option(LEATHER))

      await user.keyboard('{Enter}')

      expect(shown('source')).toEqual(ITEMS)
      expect(shown('target')).toEqual([])
      expect(option(LEATHER)).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('moves the selected Leather seats only when focus is on Sunroof', async () => {
      const { user } = await render(<Basic />)
      await user.click(option(LEATHER))
      await focus(option(SUNROOF))
      expect(selectedIn('source')).toEqual([LEATHER])

      await user.keyboard('{Enter}')

      expect(shown('target')).toEqual([LEATHER])
      expect(shown('source')).toContain(SUNROOF)
    })

    it('leaves the moved Items unselected and out of the source selection, with reason none', async () => {
      const onSourceSelection = vi.fn()
      const onTargetSelection = vi.fn()
      const { user } = await render(
        <Basic
          sourceListProps={{ onSelectionChange: onSourceSelection }}
          targetListProps={{ onSelectionChange: onTargetSelection }}
        />,
      )
      await user.click(option(LEATHER))
      await user.click(option(SUNROOF))
      expect(selectedIn('source')).toEqual([LEATHER, SUNROOF])
      const before = onSourceSelection.mock.calls.length

      await user.keyboard('{Enter}')

      expect(shown('target')).toEqual([LEATHER, SUNROOF])
      expect(selectedIn('target')).toEqual([])
      expect(selectedIn('source')).toEqual([])
      expect(onSourceSelection).toHaveBeenCalledTimes(before + 1)
      expect(values(onSourceSelection).at(-1)).toEqual([])
      expect(reasons(onSourceSelection).at(-1)).toBe('none')
      expect(onTargetSelection).not.toHaveBeenCalled()
    })
  })

  describe('actions', () => {
    it('moves the selection with Add and keeps focus on Add', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onValueChange }} />)
      await user.click(option(LEATHER))
      expect(option(LEATHER)).toHaveFocus()

      await user.click(action('moveToTarget'))

      expect(shown('target')).toEqual([LEATHER])
      expect(action('moveToTarget')).toHaveFocus()
      expect(details(onValueChange)).toMatchObject({
        reason: 'trigger-press',
        action: 'moveToTarget',
        items: [LEATHER],
      })
    })

    it('makes Add aria-disabled after the press while it keeps focus', async () => {
      const { user } = await render(<Basic />)
      await user.click(option(LEATHER))
      expectApplies('moveToTarget')

      await user.click(action('moveToTarget'))

      expectActionDisabled('moveToTarget')
      expect(action('moveToTarget')).toHaveFocus()
    })

    it('moves every enabled Item with the move-all Action and keeps the disabled one', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<WithDisabled rootProps={{ onValueChange }} />)

      await user.click(action('moveAllToTarget'))

      expect(shown('target')).toEqual([LEATHER, RACK, REAR, SUNROOF, HITCH])
      expect(shown('source')).toEqual([FRONT])
      expect(details(onValueChange)).toMatchObject({
        reason: 'trigger-press',
        action: 'moveAllToTarget',
        from: 'source',
        to: 'target',
      })
    })

    it('moves back the selection with Remove and every enabled Item with the move-all-back Action', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <WithDisabled defaultValue={[FRONT, RACK, SUNROOF]} rootProps={{ onValueChange }} />,
      )
      await user.click(option(RACK))

      await user.click(action('moveToSource'))
      expect(shown('target')).toEqual([FRONT, SUNROOF])
      expect(shown('source')).toEqual([LEATHER, RACK, REAR, HITCH])
      expect(action('moveToSource')).toHaveFocus()

      await user.click(action('moveAllToSource'))
      expect(shown('target')).toEqual([FRONT])
      expect(details(onValueChange)).toMatchObject({
        action: 'moveAllToSource',
        from: 'target',
        to: 'source',
      })
    })

    it('calls nothing on a press of an aria-disabled Action', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onValueChange }} />)
      expectActionDisabled('moveToTarget')

      await user.click(action('moveToTarget'))

      expect(onValueChange).not.toHaveBeenCalled()
      expect(shown('target')).toEqual([])
    })

    it('presses an Action with Enter and with Space, reason trigger-press', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onValueChange }} />)
      await user.click(option(LEATHER))
      await focus(action('moveToTarget'))

      await user.keyboard('{Enter}')
      expect(shown('target')).toEqual([LEATHER])

      await user.click(option(FRONT))
      await focus(action('moveToTarget'))
      await user.keyboard('[Space]')
      expect(shown('target')).toEqual([LEATHER, FRONT])
      expect(reasons(onValueChange)).toEqual(['trigger-press', 'trigger-press'])
    })

    it('makes every Action aria-disabled when disabled and when read-only', async () => {
      const lists = {
        defaultValue: [RACK],
        sourceListProps: { defaultSelection: [LEATHER] },
        targetListProps: { defaultSelection: [RACK] },
      }
      const first = await render(<Disabled {...lists} />)
      for (const name of ACTIONS) {
        expectActionDisabled(name)
      }
      first.unmount()

      await render(<ReadOnly {...lists} />)
      for (const name of ACTIONS) {
        expectActionDisabled(name)
      }
    })

    it('names the icon-only Actions "Move all to Chosen" and "Move all to Available"', async () => {
      await render(<Basic />)

      expect(screen.getByRole('button', { name: 'Move all to Chosen' })).toBe(
        action('moveAllToTarget'),
      )
      expect(screen.getByRole('button', { name: 'Move all to Available' })).toBe(
        action('moveAllToSource'),
      )
    })

    it('moves with actionsRef.move, returning true, with reason imperative-action', async () => {
      const actionsRef: { current: any } = { current: null }
      const onValueChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ actionsRef, onValueChange }} />)
      await user.click(option(LEATHER))
      let result: unknown
      await act(async () => {
        result = actionsRef.current.move('moveToTarget')
      })

      expect(result).toBe(true)
      expect(shown('target')).toEqual([LEATHER])
      expect(details(onValueChange)).toMatchObject({
        reason: 'imperative-action',
        action: 'moveToTarget',
      })
    })

    it('returns false from actionsRef.move when the action does not apply', async () => {
      const actionsRef: { current: any } = { current: null }
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ actionsRef, onValueChange }} />)
      let result: unknown
      await act(async () => {
        result = actionsRef.current.move('moveToTarget')
      })

      expect(result).toBe(false)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(shown('target')).toEqual([])
    })
  })

  describe('double click', () => {
    it('moves Sunroof alone on a double click, reason pointer', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onValueChange }} />)

      await user.dblClick(option(SUNROOF))

      expect(shown('target')).toEqual([SUNROOF])
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(details(onValueChange)).toMatchObject({
        reason: 'pointer',
        action: 'moveToTarget',
        items: [SUNROOF],
      })
    })

    it('moves Sunroof and leaves Leather seats selected in Available', async () => {
      const { user } = await render(<Basic />)
      await user.click(option(LEATHER))
      expect(selectedIn('source')).toEqual([LEATHER])

      await user.dblClick(option(SUNROOF))

      expect(shown('target')).toEqual([SUNROOF])
      expect(shown('source')).toContain(LEATHER)
      expect(selectedIn('source')).toEqual([LEATHER])
    })

    it('puts the selection back to the one before the double click, minus the moved Item', async () => {
      const onSelectionChange = vi.fn()
      const { user } = await render(<Basic sourceListProps={{ onSelectionChange }} />)
      await user.click(option(LEATHER))
      await user.click(option(SUNROOF))
      expect(selectedIn('source')).toEqual([LEATHER, SUNROOF])

      await user.dblClick(option(SUNROOF))

      expect(shown('target')).toEqual([SUNROOF])
      expect(selectedIn('source')).toEqual([LEATHER])
      expect(values(onSelectionChange).at(-1)).toEqual([LEATHER])
      expect(reasons(onSelectionChange).at(-1)).toBe('none')
    })

    it('moves nothing on a double click with moveOnDoubleClick={false}', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Basic rootProps={{ moveOnDoubleClick: false, onValueChange }} />,
      )

      await user.dblClick(option(SUNROOF))

      expect(shown('target')).toEqual([])
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('moves nothing on a double click on a disabled Item', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<WithDisabled rootProps={{ onValueChange }} />)

      await user.dblClick(option(FRONT))

      expect(shown('source')).toContain(FRONT)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('moves nothing on a double click when read-only', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<ReadOnly rootProps={{ onValueChange }} />)

      await user.dblClick(option(SUNROOF))

      expect(shown('source')).toEqual(ITEMS)
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('reorder', () => {
    it('moves the focused Item one place with Alt+ArrowDown and keeps focus on it', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Reorderable rootProps={{ onValueChange }} />)
      await focus(option(RACK))
      expect(shown('target')).toEqual([RACK, SUNROOF])

      await user.keyboard('{Alt>}{ArrowDown}{/Alt}')

      expect(shown('target')).toEqual([SUNROOF, RACK])
      expect(option(RACK)).toHaveFocus()
      expect(details(onValueChange)).toMatchObject({
        reason: 'keyboard',
        action: 'moveDown',
        items: [RACK],
        from: 'target',
        to: 'target',
      })
    })

    it('moves two selected non-adjacent Items one place each and keeps their gap', async () => {
      const { user } = await render(
        <Reorderable defaultValue={[LEATHER, FRONT, RACK, REAR, SUNROOF]} />,
      )
      await user.click(option(LEATHER))
      await user.click(option(RACK))
      expect(selectedIn('target')).toEqual([LEATHER, RACK])

      await user.keyboard('{Alt>}{ArrowDown}{/Alt}')

      expect(shown('target')).toEqual([FRONT, LEATHER, REAR, RACK, SUNROOF])
      expect(selectedIn('target')).toEqual([LEATHER, RACK])
    })

    it('changes nothing, prevents the key and says nothing with Alt+ArrowUp on the first Item', async () => {
      const onValueChange = vi.fn()
      await render(<Reorderable rootProps={{ onValueChange }} />)
      await focus(option(RACK))

      expect(await fireEvent.keyDown(option(RACK), { key: 'ArrowUp', altKey: true })).toBe(false)
      await settle()

      expect(shown('target')).toEqual([RACK, SUNROOF])
      expect(onValueChange).not.toHaveBeenCalled()
      expect(announced()).toBe('')
    })

    it('makes moveUp aria-disabled while the selected Item is first', async () => {
      const { user } = await render(<Reorderable />)

      await user.click(option(RACK))

      expect(selectedIn('target')).toEqual([RACK])
      expectActionDisabled('moveUp')
      expectApplies('moveDown')
    })

    it('reorders with a moveDown press, from and to target, action moveDown', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Reorderable rootProps={{ onValueChange }} />)
      await user.click(option(RACK))

      await user.click(action('moveDown'))

      expect(shown('target')).toEqual([SUNROOF, RACK])
      expect(details(onValueChange)).toMatchObject({
        reason: 'trigger-press',
        action: 'moveDown',
        from: 'target',
        to: 'target',
      })
    })

    it('moves the selection one place with a moveUp press and keeps focus on the Action', async () => {
      const { user } = await render(<Reorderable />)
      await user.click(option(SUNROOF))

      await user.click(action('moveUp'))

      expect(shown('target')).toEqual([SUNROOF, RACK])
      expect(action('moveUp')).toHaveFocus()
    })

    it('does not prevent Alt+ArrowDown and changes nothing without reorderable', async () => {
      const onValueChange = vi.fn()
      await render(<Chosen rootProps={{ onValueChange }} />)
      await focus(option(RACK))

      expect(await fireEvent.keyDown(option(RACK), { key: 'ArrowDown', altKey: true })).toBe(true)

      expect(shown('target')).toEqual([RACK, SUNROOF])
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('changes nothing with Alt+ArrowUp in Available', async () => {
      const onValueChange = vi.fn()
      await render(<Reorderable rootProps={{ onValueChange }} />)
      await focus(option(FRONT))

      expect(await fireEvent.keyDown(option(FRONT), { key: 'ArrowUp', altKey: true })).toBe(true)

      expect(shown('source')).toEqual([LEATHER, FRONT, REAR, HITCH])
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('filter', () => {
    it('shows Rear bike rack and Rear seat warmers for "rear" and for "REAR"', async () => {
      await render(<Filtered />)
      expect(shown('source')).toEqual(ITEMS)

      await typeQuery(filter('source'), 'rear')
      expect(shown('source')).toEqual([RACK, REAR])

      await typeQuery(filter('source'), 'REAR')
      expect(shown('source')).toEqual([RACK, REAR])
    })

    it('uses a custom filter in place of the default', async () => {
      const startsWith = vi.fn((item: unknown, query: string) =>
        String(item).toLowerCase().startsWith(query.toLowerCase()),
      )
      await render(<Filtered rootProps={{ filter: startsWith }} />)

      await typeQuery(filter('source'), 'r')

      expect(shown('source')).toEqual([RACK, REAR])
      expect(startsWith).toHaveBeenCalledWith(LEATHER, 'r')
    })

    it('takes a selected Item the query hides out of the selection, reason none', async () => {
      const onSelectionChange = vi.fn()
      const { user } = await render(<Filtered sourceListProps={{ onSelectionChange }} />)
      await user.click(option(SUNROOF))
      expect(selectedIn('source')).toEqual([SUNROOF])

      await typeQuery(filter('source'), 'rear')

      expect(values(onSelectionChange).at(-1)).toEqual([])
      expect(reasons(onSelectionChange).at(-1)).toBe('none')
    })

    it('does not reselect the hidden Item when the query is cleared', async () => {
      const { user } = await render(<Filtered />)
      await user.click(option(SUNROOF))
      await typeQuery(filter('source'), 'rear')
      expect(queryOption(SUNROOF)).toBe(null)

      await typeQuery(filter('source'), '')

      expect(option(SUNROOF)).toHaveAttribute('aria-selected', 'false')
      expect(selectedIn('source')).toEqual([])
    })

    it('moves only the shown Items with the move-all Action', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Filtered rootProps={{ onValueChange }} />)
      await typeQuery(filter('source'), 'rear')
      expect(shown('source')).toEqual([RACK, REAR])

      await user.click(action('moveAllToTarget'))

      expect(shown('target')).toEqual([RACK, REAR])
      expect(details(onValueChange).items).toEqual([RACK, REAR])
    })

    it('selects only the shown Items with Ctrl+A', async () => {
      const onSelectionChange = vi.fn()
      const { user } = await render(<Filtered sourceListProps={{ onSelectionChange }} />)
      await typeQuery(filter('source'), 'rear')
      await focus(option(RACK))

      await user.keyboard('{Control>}a{/Control}')
      expect(values(onSelectionChange).at(-1)).toEqual([RACK, REAR])

      await typeQuery(filter('source'), '')
      expect(selectedIn('source')).toEqual([RACK, REAR])
    })

    it('moves focus from the Filter to the first shown Item with ArrowDown', async () => {
      const { user } = await render(<Filtered />)
      await focus(filter('source'))
      await typeQuery(filter('source'), 'rear')
      expect(filter('source')).toHaveFocus()

      await user.keyboard('{ArrowDown}')

      expect(option(RACK)).toHaveFocus()
    })

    it('keeps focus in the Filter while ArrowDown navigates IME candidates', async () => {
      await render(<Filtered />)
      await focus(filter('source'))
      await fireEvent.keyDown(filter('source'), { key: 'ArrowDown', isComposing: true })
      expect(composingKey(filter('source'), 'ArrowDown')).toBe(true)
      expect(filter('source')).toHaveFocus()
    })

    it('clears a non-empty Filter with Escape, reason input-clear, and prevents the key', async () => {
      const onQueryChange = vi.fn()
      await render(<Filtered sourceFilterProps={{ onValueChange: onQueryChange }} />)
      await focus(filter('source'))
      await typeQuery(filter('source'), 'rear')
      expect(filter('source').value).toBe('rear')

      expect(await fireEvent.keyDown(filter('source'), { key: 'Escape' })).toBe(false)

      expect(filter('source').value).toBe('')
      expect(shown('source')).toEqual(ITEMS)
      expect(values(onQueryChange).at(-1)).toBe('')
      expect(reasons(onQueryChange).at(-1)).toBe('input-clear')
    })

    it('does not prevent Escape in an empty Filter', async () => {
      const onQueryChange = vi.fn()
      await render(<Filtered sourceFilterProps={{ onValueChange: onQueryChange }} />)
      await focus(filter('source'))
      expect(filter('source').value).toBe('')

      expect(await fireEvent.keyDown(filter('source'), { key: 'Escape' })).toBe(true)

      expect(onQueryChange).not.toHaveBeenCalled()
    })

    it('prevents Enter in the Filter and submits nothing', async () => {
      const onSubmit = vi.fn((event: any) => event.preventDefault())
      const { user } = await render(<Filtered form onSubmit={onSubmit} />)
      await focus(filter('source'))
      await typeQuery(filter('source'), 'rear')

      expect(await fireEvent.keyDown(filter('source'), { key: 'Enter' })).toBe(false)
      await user.keyboard('{Enter}')

      expect(onSubmit).not.toHaveBeenCalled()
      expect(shown('target')).toEqual([])
    })

    it('sets data-filtered on the side’s parts while its Filter has a query', async () => {
      await render(<Filtered />)
      for (const part of sourceParts()) {
        expect(part).not.toHaveAttribute('data-filtered')
      }

      await typeQuery(filter('source'), 'rear')

      for (const part of sourceParts()) {
        expect(part).toHaveAttribute('data-filtered')
      }
      expect(list('target')).not.toHaveAttribute('data-filtered')
      expect(sidePart('target')).not.toHaveAttribute('data-filtered')
    })

    it('sets data-filtered on the Empty when the query hides every Item', async () => {
      await render(<Filtered />)
      expect(queryEmpty('source')).toBe(null)

      await typeQuery(filter('source'), 'zzz')

      expect(empty('source')).toHaveAttribute('data-filtered')
      expect(list('source')).toHaveAttribute('data-empty')
      expect(list('source')).toHaveAttribute('data-filtered')
    })

    it("disables the Filter with the Root, and lets the Filter's own disabled win", async () => {
      const disabled = await render(<Disabled filters />)
      expect(filter('source')).toBeDisabled()
      expect(filter('source')).toHaveAttribute('data-disabled')
      disabled.unmount()

      const enabled = await render(<Disabled filters sourceFilterProps={{ disabled: false }} />)
      expect(filter('source')).not.toBeDisabled()
      expect(filter('target')).toBeDisabled()
      enabled.unmount()

      await render(<Filtered sourceFilterProps={{ disabled: true }} />)
      expect(filter('source')).toBeDisabled()
      expect(filter('target')).not.toBeDisabled()
    })

    it('adds nothing to the form data', async () => {
      await render(<Filtered form />)
      await typeQuery(filter('source'), 'rear')
      expect(filter('source').value).toBe('rear')

      expect(Array.from(new FormData(form()).entries())).toEqual([])
    })
  })

  describe('announcements', () => {
    it('says "Sunroof moved to Chosen" for a move of one Item', async () => {
      const { user } = await render(<Basic />)
      await focus(option(SUNROOF))
      expect(announced()).toBe('')

      await user.keyboard('{Enter}')
      await settle()

      expect(announced()).toBe('Sunroof moved to Chosen')
    })

    it('says "2 items moved to Chosen" for a move of two', async () => {
      const { user } = await render(<Basic />)
      await user.click(option(LEATHER))
      await user.click(option(SUNROOF))

      await user.click(action('moveToTarget'))
      await settle()

      expect(announced()).toBe('2 items moved to Chosen')
    })

    it('says "Sunroof moved to position 1 of 2" for a reorder', async () => {
      const { user } = await render(<Reorderable />)
      await focus(option(SUNROOF))

      await user.keyboard('{Alt>}{ArrowUp}{/Alt}')
      await settle()

      expect(shown('target')).toEqual([SUNROOF, RACK])
      expect(announced()).toBe('Sunroof moved to position 1 of 2')
    })

    describe('with fake timers', () => {
      useWarningClock()

      it('says the filter result 500 ms after the query settles and nothing before', async () => {
        await render(<Filtered />)
        await focus(filter('source'))

        await typeQuery(filter('source'), 'rear')
        await tick(499)
        expect(announced()).toBe('')
        await tick(1)
        expect(announced()).toBe('2 items shown')

        await typeQuery(filter('source'), 'zzz')
        await tick(500)
        expect(announced()).toBe('No items match')
      })
    })

    it('says nothing for a controlled value change from outside', async () => {
      const { user } = await render(<Controlled />)
      expect(shown('target')).toEqual([])

      await user.click(byTestId('set-value'))
      await settle()

      expect(shown('target')).toEqual([SUNROOF])
      expect(announced()).toBe('')
    })

    it('says nothing for a canceled change', async () => {
      const onValueChange = vi.fn((_value: unknown, eventDetails: any) => eventDetails.cancel())
      const { user } = await render(<Basic rootProps={{ onValueChange }} />)
      await focus(option(SUNROOF))

      await user.keyboard('{Enter}')
      await settle()

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(announced()).toBe('')
    })

    it('changes the region when the same text is said twice', async () => {
      const { user } = await render(<Basic rootProps={{ labels: { movedOne: 'Done' } }} />)
      await focus(option(SUNROOF))
      await user.keyboard('{Enter}')
      await settle()
      expect(announced()).toBe('Done')
      const mutations = recordMutations(status())
      cleanups.push(mutations.stop)

      await user.keyboard('{Enter}')
      await settle()

      expect(shown('target')).toEqual([SUNROOF, HITCH])
      expect(mutations.take().length).toBeGreaterThan(0)
      expect(announced()).toBe('Done')
    })

    it('says nothing for an empty moved label and keeps the other defaults of a partial labels', async () => {
      const { user } = await render(<Basic rootProps={{ labels: { moved: '' } }} />)
      await user.click(option(LEATHER))
      await user.click(option(SUNROOF))

      await user.click(action('moveToTarget'))
      await settle()
      expect(shown('target')).toEqual([LEATHER, SUNROOF])
      expect(announced()).toBe('')

      await focus(option(HITCH))
      await user.keyboard('{Enter}')
      await settle()
      expect(announced()).toBe('Tow hitch moved to Chosen')
      expect(screen.getByRole('button', { name: 'Move all to Chosen' })).toBe(
        action('moveAllToTarget'),
      )
    })

    it('writes the status after focus moved to the next Item', async () => {
      const { user } = await render(<Basic />)
      await focus(option(SUNROOF))
      const statusAtFocus: string[] = []
      const onFocusIn = (event: FocusEvent) => {
        if (event.target === option(HITCH)) {
          statusAtFocus.push(announced())
        }
      }
      document.addEventListener('focusin', onFocusIn)
      cleanups.push(() => document.removeEventListener('focusin', onFocusIn))

      await user.keyboard('{Enter}')
      await settle()

      expect(option(HITCH)).toHaveFocus()
      expect(statusAtFocus).toEqual([''])
      expect(announced()).toBe('Sunroof moved to Chosen')
    })
  })

  describe('controlled and events', () => {
    it('calls onValueChange once per gesture with action, items, from and to', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onValueChange }} />)
      await user.click(option(LEATHER))
      await user.click(option(SUNROOF))
      expect(onValueChange).not.toHaveBeenCalled()

      await user.click(action('moveToTarget'))

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(values(onValueChange)).toEqual([[LEATHER, SUNROOF]])
      expect(details(onValueChange)).toMatchObject({
        action: 'moveToTarget',
        items: [LEATHER, SUNROOF],
        from: 'source',
        to: 'target',
      })
    })

    it('keeps the value, both selections and focus when eventDetails.cancel() is called', async () => {
      const onValueChange = vi.fn((_value: unknown, eventDetails: any) => eventDetails.cancel())
      const onSourceSelection = vi.fn()
      const onTargetSelection = vi.fn()
      const { user } = await render(
        <Chosen
          rootProps={{ onValueChange }}
          sourceListProps={{ onSelectionChange: onSourceSelection }}
          targetListProps={{ onSelectionChange: onTargetSelection }}
        />,
      )
      await user.click(option(RACK))
      await user.click(option(LEATHER))
      const counts = [onSourceSelection.mock.calls.length, onTargetSelection.mock.calls.length]

      await user.keyboard('{Enter}')

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(shown('source')).toEqual([LEATHER, FRONT, REAR, HITCH])
      expect(shown('target')).toEqual([RACK, SUNROOF])
      expect(selectedIn('source')).toEqual([LEATHER])
      expect(selectedIn('target')).toEqual([RACK])
      expect(option(LEATHER)).toHaveFocus()
      expect([onSourceSelection.mock.calls.length, onTargetSelection.mock.calls.length]).toEqual(
        counts,
      )
    })

    it('keeps both Lists as they were when the controlled setter is never called', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Controlled frozen onValueChange={onValueChange} />)
      await focus(option(SUNROOF))

      await user.keyboard('{Enter}')

      expect(values(onValueChange)).toEqual([[SUNROOF]])
      expect(shown('source')).toEqual(ITEMS)
      expect(shown('target')).toEqual([])
      expect(hiddenValues()).toEqual([])
    })

    it('moves the Item on an outside value change and prunes the old side’s selection, reason none', async () => {
      const onValueChange = vi.fn()
      const onSelectionChange = vi.fn()
      const { user } = await render(
        <Controlled onValueChange={onValueChange} sourceListProps={{ onSelectionChange }} />,
      )
      await user.click(option(SUNROOF))
      expect(selectedIn('source')).toEqual([SUNROOF])

      await user.click(byTestId('set-value'))

      expect(shown('target')).toEqual([SUNROOF])
      expect(values(onSelectionChange).at(-1)).toEqual([])
      expect(reasons(onSelectionChange).at(-1)).toBe('none')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('calls onSelectionChange with reason pointer for a click and keyboard for Space', async () => {
      const onSelectionChange = vi.fn()
      const { user } = await render(<Basic sourceListProps={{ onSelectionChange }} />)

      await user.click(option(LEATHER))
      await focus(option(FRONT))
      await user.keyboard('[Space]')

      expect(values(onSelectionChange)).toEqual([[LEATHER], [LEATHER, FRONT]])
      expect(reasons(onSelectionChange)).toEqual(['pointer', 'keyboard'])
    })

    it('prunes the selection when a new items leaves the selected Item out', async () => {
      const onSelectionChange = vi.fn()
      const { user, rerender } = await render(<Basic sourceListProps={{ onSelectionChange }} />)
      await user.click(option(SUNROOF))
      expect(selectedIn('source')).toEqual([SUNROOF])

      await rerender(
        <Basic
          items={ITEMS.filter((item) => item !== SUNROOF)}
          sourceListProps={{ onSelectionChange }}
        />,
      )

      expect(queryOption(SUNROOF)).toBe(null)
      expect(values(onSelectionChange).at(-1)).toEqual([])
      expect(reasons(onSelectionChange).at(-1)).toBe('none')
    })
  })

  describe('forms', () => {
    it('submits upgrades=Rear bike rack&upgrades=Sunroof in the chosen order', async () => {
      const onSubmit = createEntriesSpy()
      const { user } = await render(<Chosen form onSubmit={onSubmit} />)

      await user.click(byTestId('submit'))

      expect(onSubmit).toHaveBeenCalledTimes(1)
      expect(onSubmit.mock.results.at(-1)?.value).toEqual([RACK, SUNROOF])
      expect(hiddenValues()).toEqual([RACK, SUNROOF])
    })

    it('submits the new order after a reorder', async () => {
      const onSubmit = createEntriesSpy()
      const { user } = await render(<Reorderable form onSubmit={onSubmit} />)
      await focus(option(RACK))
      await user.keyboard('{Alt>}{ArrowDown}{/Alt}')
      expect(shown('target')).toEqual([SUNROOF, RACK])

      await user.click(byTestId('submit'))

      expect(onSubmit.mock.results.at(-1)?.value).toEqual([SUNROOF, RACK])
    })

    it('submits itemToStringValue for object items', async () => {
      const onSubmit = createEntriesSpy()
      const { user } = await render(
        <Objects form defaultValue={[objectOf(SUNROOF), objectOf(RACK)]} onSubmit={onSubmit} />,
      )
      expect(shown('target')).toEqual([SUNROOF, RACK])

      await user.click(byTestId('submit'))

      expect(onSubmit.mock.results.at(-1)?.value).toEqual(['sunroof', 'rear-bike-rack'])
    })

    it('submits no upgrades while the chosen List is empty', async () => {
      const onSubmit = createEntriesSpy()
      const { user } = await render(<InForm onSubmit={onSubmit} />)

      await user.click(byTestId('submit'))

      expect(onSubmit).toHaveBeenCalledTimes(1)
      expect(onSubmit.mock.results.at(-1)?.value).toEqual([])
    })

    it('blocks the submit and sets data-invalid for Required with nothing chosen', async () => {
      const onFormSubmit = vi.fn()
      const { user } = await render(<Required onFormSubmit={onFormSubmit} />)
      expect(root()).not.toHaveAttribute('data-invalid')

      await user.click(byTestId('base-submit'))

      expect(onFormSubmit).not.toHaveBeenCalled()
      expect(root()).toHaveAttribute('data-invalid')
    })

    it('moves focus to Available’s tab stop on an invalid submit', async () => {
      const { user } = await render(<Required />)
      expect(option(LEATHER)).toHaveAttribute('tabindex', '0')

      await user.click(byTestId('base-submit'))

      expect(option(LEATHER)).toHaveFocus()
    })

    it('submits nothing when disabled', async () => {
      const onSubmit = createEntriesSpy()
      const { user } = await render(
        <Disabled form defaultValue={[RACK, SUNROOF]} onSubmit={onSubmit} />,
      )
      expect(hiddenValues()).toEqual([RACK, SUNROOF])

      await user.click(byTestId('submit'))

      expect(onSubmit.mock.results.at(-1)?.value).toEqual([])
    })

    it('submits under the Field’s name in place of the Root’s', async () => {
      await render(<Chosen form fieldProps={{ name: 'addons' }} />)

      expect(entries(form(), 'addons')).toEqual([RACK, SUNROOF])
      expect(entries(form(), 'upgrades')).toEqual([])
    })
  })

  describe('form reset', () => {
    it('brings back defaultValue, the default selections and the default queries on form.reset() and on the reset button', async () => {
      const onValueChange = vi.fn()
      const onSelectionChange = vi.fn()
      const onQueryChange = vi.fn()
      const { user } = await render(
        <Filtered
          form
          defaultValue={[RACK]}
          rootProps={{ onValueChange }}
          sourceListProps={{ defaultSelection: [LEATHER], onSelectionChange }}
          sourceFilterProps={{ defaultValue: 'seat', onValueChange: onQueryChange }}
        />,
      )
      const change = async () => {
        await user.click(option(FRONT))
        await user.click(action('moveToTarget'))
        await typeQuery(filter('source'), 'warm')
        expect(shown('target')).toEqual([RACK, LEATHER, FRONT])
        expect(filter('source').value).toBe('warm')
      }
      expect(shown('source')).toEqual([LEATHER, FRONT, REAR])
      await change()
      const counts = () => [
        onValueChange.mock.calls.length,
        onSelectionChange.mock.calls.length,
        onQueryChange.mock.calls.length,
      ]
      const beforeFirst = counts()

      await resetForm(form())

      expectResetDefaults()
      expect(counts()).toEqual(beforeFirst.map((count) => count + 1))
      expect(values(onValueChange).at(-1)).toEqual([RACK])
      expect(values(onSelectionChange).at(-1)).toEqual([LEATHER])
      expect(values(onQueryChange).at(-1)).toBe('seat')
      expect([
        reasons(onValueChange).at(-1),
        reasons(onSelectionChange).at(-1),
        reasons(onQueryChange).at(-1),
      ]).toEqual(['none', 'none', 'none'])

      await change()
      const beforeSecond = counts()
      await user.click(byTestId('reset'))
      await afterTasks()

      expectResetDefaults()
      expect(counts()).toEqual(beforeSecond.map((count) => count + 1))
    })

    it('resets through the replacement owner in the same task', async () => {
      const original = document.body.appendChild(document.createElement('form'))
      original.id = 'owner'
      cleanups.push(() => original.remove())
      const onValueChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ form: 'owner', onValueChange }} />)
      await user.click(action('moveAllToTarget'))
      expect(onValueChange.mock.calls[0][0].length).toBeGreaterThan(0)
      const replacement = document.createElement('form')
      replacement.id = 'owner'
      cleanups.push(() => replacement.remove())
      original.replaceWith(replacement)
      await resetForm(replacement)
      expect(onValueChange.mock.calls[1][0]).toEqual([])
    })

    it('keeps the moved state when a reset listener calls preventDefault()', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<InForm rootProps={{ onValueChange }} />)
      await focus(option(SUNROOF))
      await user.keyboard('{Enter}')
      expect(shown('target')).toEqual([SUNROOF])
      form().addEventListener('reset', (event) => event.preventDefault())

      await resetForm(form())

      expect(shown('target')).toEqual([SUNROOF])
      expect(hiddenValues()).toEqual([SUNROOF])
      expect(entries(form())).toEqual([SUNROOF])
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('calls nothing on a reset with nothing changed', async () => {
      const onValueChange = vi.fn()
      const onSelectionChange = vi.fn()
      const onQueryChange = vi.fn()
      await render(
        <Filtered
          form
          defaultValue={[RACK]}
          rootProps={{ onValueChange }}
          sourceListProps={{ onSelectionChange }}
          sourceFilterProps={{ onValueChange: onQueryChange }}
        />,
      )

      await resetForm(form())

      expect(shown('target')).toEqual([RACK])
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onSelectionChange).not.toHaveBeenCalled()
      expect(onQueryChange).not.toHaveBeenCalled()
    })

    it('calls a controlled Root with defaultValue and keeps what its state says', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Controlled form frozen onValueChange={onValueChange} />)
      await user.click(byTestId('set-value'))
      expect(shown('target')).toEqual([SUNROOF])

      await resetForm(form())

      expect(values(onValueChange)).toEqual([[]])
      expect(reasons(onValueChange)).toEqual(['none'])
      expect(shown('target')).toEqual([SUNROOF])
      expect(hiddenValues()).toEqual([SUNROOF])
      expect(entries(form())).toEqual([SUNROOF])
    })

    it('says nothing on a reset', async () => {
      const { user } = await render(<InForm />)
      await focus(option(SUNROOF))
      await user.keyboard('{Enter}')
      await settle()
      expect(announced()).toBe('Sunroof moved to Chosen')
      const mutations = recordMutations(status())
      cleanups.push(mutations.stop)

      await resetForm(form())
      await settle()

      expect(shown('target')).toEqual([])
      expect(mutations.take()).toEqual([])
    })
  })

  describe('field and fieldset', () => {
    it('names the group by Field.Label and neither List', async () => {
      await render(<Basic />)
      const fieldLabelId = byTestId('field-label').id

      expect(root().getAttribute('aria-labelledby')).toContain(fieldLabelId)
      expect(list('source').getAttribute('aria-labelledby')).not.toContain(fieldLabelId)
      expect(list('target').getAttribute('aria-labelledby')).not.toContain(fieldLabelId)
    })

    it('does not register the Lists or Filters as the Field’s control', async () => {
      const { user } = await render(<Filtered />)
      const field = byTestId('field')
      await focus(filter('source'))
      await typeQuery(filter('source'), 'rear')

      expect(field).not.toHaveAttribute('data-dirty')
      expect(filter('source').getAttribute('aria-labelledby') ?? '').not.toContain(
        byTestId('field-label').id,
      )

      await user.click(option(RACK))
      await user.click(action('moveToTarget'))
      expect(field).toHaveAttribute('data-dirty')
      expect(root()).toHaveAttribute('data-dirty')

      await user.click(byTestId('after'))
      expect(field).toHaveAttribute('data-touched')
      expect(root()).toHaveAttribute('data-touched')
    })

    it('names the Root by a Fieldset legend and not the Lists', async () => {
      await render(<Basic naming="fieldset" />)
      const legendId = byTestId('legend').id

      expect(legendId).not.toBe('')
      expect(root().getAttribute('aria-labelledby')).toContain(legendId)
      expect(list('source')).toHaveAttribute('aria-labelledby', label('source').id)
      expect(list('target')).toHaveAttribute('aria-labelledby', label('target').id)
    })

    it('puts Field.Description in the group’s aria-describedby', async () => {
      await render(<Basic description />)

      expect(root().getAttribute('aria-describedby')).toContain(byTestId('description').id)
      expect(byTestId('description').id).not.toBe('')
    })

    it('sets data-filled on the Root while the value is not empty', async () => {
      const { user } = await render(<Basic />)
      expect(root()).not.toHaveAttribute('data-filled')

      await focus(option(SUNROOF))
      await user.keyboard('{Enter}')
      expect(root()).toHaveAttribute('data-filled')

      await focus(option(SUNROOF))
      await user.keyboard('{Enter}')
      expect(shown('target')).toEqual([])
      expect(root()).not.toHaveAttribute('data-filled')
    })
  })

  describe('empty list', () => {
    it('moves focus to the empty Available List after Ctrl+A and Enter', async () => {
      const { user } = await render(<Basic />)
      await focus(option(LEATHER))

      await user.keyboard('{Control>}a{/Control}')
      expect(selectedIn('source')).toHaveLength(6)
      await user.keyboard('{Enter}')

      expect(shown('source')).toEqual([])
      expect(shown('target')).toEqual(ITEMS)
      expect(list('source')).toHaveFocus()
    })

    it('changes nothing with the arrow keys, Space and Enter on the empty List', async () => {
      const onValueChange = vi.fn()
      const onSelectionChange = vi.fn()
      const { user } = await render(
        <Basic
          items={[SUNROOF]}
          rootProps={{ onValueChange }}
          sourceListProps={{ onSelectionChange }}
        />,
      )
      await focus(option(SUNROOF))
      await user.keyboard('{Enter}')
      expect(list('source')).toHaveFocus()
      expect(onValueChange).toHaveBeenCalledTimes(1)

      await user.keyboard('{ArrowDown}{ArrowUp}[Space]{Enter}')

      expect(list('source')).toHaveFocus()
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onSelectionChange).not.toHaveBeenCalled()
      expect(shown('target')).toEqual([SUNROOF])
    })

    it('moves focus to the first Item when an actionsRef move fills the focused empty List', async () => {
      const actionsRef: { current: any } = { current: null }
      await render(
        <Basic
          items={[LEATHER, SUNROOF]}
          defaultValue={[LEATHER, SUNROOF]}
          rootProps={{ actionsRef }}
          targetListProps={{ defaultSelection: [SUNROOF] }}
        />,
      )
      await focus(list('source'))
      expect(list('source')).toHaveFocus()

      await act(async () => {
        actionsRef.current.move('moveToSource')
      })

      expect(shown('source')).toEqual([SUNROOF])
      expect(option(SUNROOF)).toHaveFocus()
    })

    it('drops tabindex and aria-describedby from the List once it has an Item', async () => {
      const actionsRef: { current: any } = { current: null }
      await render(
        <Basic
          items={[LEATHER, SUNROOF]}
          defaultValue={[LEATHER, SUNROOF]}
          rootProps={{ actionsRef }}
        />,
      )
      expect(list('source')).toHaveAttribute('tabindex', '0')
      expect(list('source')).toHaveAttribute('aria-describedby', empty('source').id)

      await act(async () => {
        actionsRef.current.move('moveAllToSource')
      })

      expect(shown('source')).toEqual([LEATHER, SUNROOF])
      expect(list('source')).not.toHaveAttribute('tabindex')
      expect(list('source')).not.toHaveAttribute('aria-describedby')
      expect(list('source')).not.toHaveAttribute('data-empty')
    })

    it('gives the Empty no data-filtered without a query', async () => {
      await render(<Filtered />)

      expect(filter('target').value).toBe('')
      expect(empty('target')).not.toHaveAttribute('data-filtered')
      expect(list('target')).toHaveAttribute('data-empty')
      expect(list('target')).not.toHaveAttribute('data-filtered')
    })
  })

  describe('warnings', () => {
    useWarningClock()

    it.skipIf(!isJSDOM)('warns once for a group with no name', async () => {
      await expect(async () => {
        await render(<Unnamed />)
        await flushWarnings()
      }).toWarnDev(GROUP_NAME)

      await expect(async () => {
        await tick(1000)
      }).not.toWarnDev()
    })

    it.skipIf(!isJSDOM)('warns with Listbox’s text for a List without a Label', async () => {
      await expect(async () => {
        await render(<Basic sourceLabel={false} />)
        await flushWarnings()
      }).toWarnDev(LIST_NAME)
    })

    it.skipIf(!isJSDOM)('warns for a Filter without a name', async () => {
      await expect(async () => {
        await render(<Filtered sourceFilterProps={{ 'aria-label': undefined }} />)
        await flushWarnings()
      }).toWarnDev(FILTER_NAME)
    })

    it.skipIf(!isJSDOM)('warns for a Root with no Action', async () => {
      await expect(async () => {
        await render(<NoActions />)
        await flushWarnings()
      }).toWarnDev(NO_ACTION)
    })

    it.skipIf(!isJSDOM)('warns for a second Source', async () => {
      await expect(async () => {
        await render(<Basic secondSource />)
        await flushWarnings()
      }).toWarnDev(SECOND_SOURCE)
    })

    it.skipIf(!isJSDOM)('warns for an Item whose value is on the other side', async () => {
      await expect(async () => {
        await render(
          <Basic
            defaultValue={[SUNROOF]}
            itemValue={(item, which) => (which === 'target' ? LEATHER : item)}
          />,
        )
        await flushWarnings()
      }).toWarnDev(ITEM_SIDE)
    })

    it.skipIf(!isJSDOM)(
      'warns for a value entry not in items and for two equal items',
      async () => {
        await expect(async () => {
          await render(<Basic defaultValue={['Moon roof']} />)
          await flushWarnings()
        }).toWarnDev(VALUE_NOT_IN_ITEMS)

        await expect(async () => {
          await render(<Basic items={[...ITEMS, SUNROOF]} suffix="-2" />)
          await flushWarnings()
        }).toWarnDev(EQUAL_ITEMS)
      },
    )

    it.skipIf(!isJSDOM)(
      'warns for value without onValueChange and for selection without onSelectionChange',
      async () => {
        await expect(async () => {
          await render(<Basic rootProps={{ value: [] }} />)
          await flushWarnings()
        }).toWarnDev(UNHANDLED_VALUE)

        await expect(async () => {
          await render(<Basic suffix="-2" targetListProps={{ selection: [] }} />)
          await flushWarnings()
        }).toWarnDev(UNHANDLED_SELECTION)
      },
    )

    it.skipIf(!isJSDOM)('warns nothing for Basic', async () => {
      await expect(async () => {
        await render(<Basic />)
        await flushWarnings()
      }).not.toWarnDev()
    })
  })

  describe('server and hydration', () => {
    it('renders both Lists, unselected options, the chosen Empty, the disabled Actions and no hidden entry', async () => {
      const { container } = await renderToString(<Basic />)
      const server = (testId: string) =>
        container.querySelector(`[data-testid="${testId}"]`) as HTMLElement

      expect(server('list-source')).toHaveAttribute('role', 'listbox')
      expect(server('list-target')).toHaveAttribute('role', 'listbox')
      const options = Array.from(server('list-source').querySelectorAll('[role="option"]'))
      expect(options.map((element) => element.textContent)).toEqual(ITEMS)
      for (const element of options) {
        expect(element).toHaveAttribute('aria-selected', 'false')
      }
      expect(server('empty-target')).toHaveTextContent('No items chosen')
      expect(server('list-target')).toHaveAttribute('data-empty')
      expect(server('list-target')).toHaveAttribute('tabindex', '0')
      expect(server('list-target')).toHaveAttribute('aria-describedby', server('empty-target').id)
      for (const name of ['moveToTarget', 'moveToSource', 'moveAllToSource']) {
        expect(server(`action-${name}`)).toHaveAttribute('aria-disabled', 'true')
      }
      expect(container.querySelectorAll('input[type="hidden"][name="upgrades"]')).toHaveLength(0)
    })

    it('renders the two hidden entries of Chosen', async () => {
      const { container } = await renderToString(<Chosen />)

      expect(
        Array.from(
          (container as HTMLElement).querySelectorAll<HTMLInputElement>(
            'input[type="hidden"][name="upgrades"]',
          ),
        ).map((input) => input.value),
      ).toEqual([RACK, SUNROOF])
    })

    it.each([
      { name: 'Basic', Fixture: Basic, target: [] as string[] },
      { name: 'Chosen', Fixture: Chosen, target: [RACK, SUNROOF] },
    ])('hydrates $name without a mismatch', async ({ Fixture, target }) => {
      const { hydrate } = await renderToString(<Fixture />)

      await expect(async () => {
        await expect(async () => {
          await hydrate()
        }).not.toErrorDev()
      }).not.toWarnDev()
      await settle()

      expect(shown('target')).toEqual(target)
      expect(screen.getByRole('group', { name: 'Upgrades' })).toBe(root())
    })

    it('renders only the matching Items for a default query', async () => {
      const { container } = await renderToString(
        <Filtered sourceFilterProps={{ defaultValue: 'rear' }} />,
      )
      const source = container.querySelector('[data-testid="list-source"]') as HTMLElement

      expect(
        Array.from(source.querySelectorAll('[role="option"]')).map(
          (element) => element.textContent,
        ),
      ).toEqual([RACK, REAR])
    })
  })

  describe.skipIf(isJSDOM)('virtualized', () => {
    it('selects through unmounted Items with Shift+End', async () => {
      const onSelectionChange = vi.fn()
      const { user } = await render(<Virtualized sourceListProps={{ onSelectionChange }} />)
      await focus(byTestId('option-0'))
      expect(within(list('source')).getAllByRole('option')).toHaveLength(8)

      await user.keyboard('{Shift>}{End}{/Shift}')

      expect((values(onSelectionChange).at(-1) as unknown[]).length).toBe(1000)
    })

    it('moves all 1,000 with the move-all Action', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Virtualized rootProps={{ onValueChange }} />)

      await user.click(action('moveAllToTarget'))

      expect((values(onValueChange).at(-1) as unknown[]).length).toBe(1000)
      expect(details(onValueChange).items).toHaveLength(1000)
    })

    it('asks for the next Item through onItemHighlighted after Enter and focuses it once mounted', async () => {
      const onItemHighlighted = vi.fn()
      const { user } = await render(<Virtualized onItemHighlighted={onItemHighlighted} />)
      await focus(byTestId('option-7'))
      expect(screen.queryByTestId('option-8')).toBe(null)

      await user.keyboard('{Enter}')
      await settle()

      expect(onItemHighlighted).toHaveBeenCalledWith(MANY[8], expect.objectContaining({ index: 7 }))
      expect(byTestId('option-8')).toHaveFocus()
    })

    it('sets aria-setsize and aria-posinset from the shown side', async () => {
      await render(<Virtualized defaultValue={[MANY[0], MANY[1]]} />)

      const source = within(list('source')).getAllByRole('option')
      expect(source[0]).toHaveTextContent('Option 2')
      expect(source[0]).toHaveAttribute('aria-posinset', '1')
      expect(source[0]).toHaveAttribute('aria-setsize', '998')
      const target = within(list('target')).getAllByRole('option')
      expect(target[1]).toHaveAttribute('aria-posinset', '2')
      expect(target[1]).toHaveAttribute('aria-setsize', '2')
    })
  })

  describe.skipIf(isJSDOM)('drag', () => {
    it('moves the selection when a selected Item is dropped on Chosen, reason drop', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Draggable rootProps={{ onValueChange }} />)
      await user.click(option(LEATHER))
      await user.click(option(FRONT))

      await dragItem(option(LEATHER), list('target'), 'end')

      expect(shown('target')).toEqual([RACK, SUNROOF, LEATHER, FRONT])
      expect(details(onValueChange)).toMatchObject({
        reason: 'drop',
        action: 'moveToTarget',
        items: [LEATHER, FRONT],
      })
    })

    it('moves an unselected Item alone', async () => {
      const { user } = await render(<Draggable />)
      await user.click(option(LEATHER))

      await dragItem(option(HITCH), list('target'), 'end')

      expect(shown('target')).toEqual([RACK, SUNROOF, HITCH])
      expect(selectedIn('source')).toEqual([LEATHER])
    })

    it('sets data-drop-target on the Chosen List while over its free area', async () => {
      await render(<Draggable />)
      const transfer = await startDrag(option(HITCH))
      expect(option(HITCH)).toHaveAttribute('data-dragging')
      expect(root()).toHaveAttribute('data-dragging')
      expect(list('target')).not.toHaveAttribute('data-drop-target')

      await dragOver(list('target'), 'end', transfer)

      expect(list('target')).toHaveAttribute('data-drop-target')
      expect(list('source')).not.toHaveAttribute('data-drop-target')
    })

    it('marks a Chosen Item before or after by its halves', async () => {
      await render(<Draggable />)
      const transfer = await startDrag(option(HITCH))

      await dragOver(option(RACK), 'start', transfer)
      expect(option(RACK)).toHaveAttribute('data-drop-target', 'before')

      await dragOver(option(SUNROOF), 'end', transfer)
      expect(option(SUNROOF)).toHaveAttribute('data-drop-target', 'after')
      expect(option(RACK)).not.toHaveAttribute('data-drop-target')
    })

    it('inserts at the drop position, from either List', async () => {
      const onValueChange = vi.fn()
      await render(<Draggable rootProps={{ onValueChange }} />)

      await dragItem(option(HITCH), option(RACK), 'start')
      expect(shown('target')).toEqual([HITCH, RACK, SUNROOF])
      expect(details(onValueChange)).toMatchObject({ action: 'moveToTarget', from: 'source' })

      await dragItem(option(SUNROOF), option(HITCH), 'start')
      expect(shown('target')).toEqual([SUNROOF, HITCH, RACK])
      expect(details(onValueChange)).toMatchObject({ from: 'target', to: 'target', reason: 'drop' })
    })

    it('does not make a disabled Item draggable', async () => {
      await render(<Draggable rootProps={{ isItemDisabled: isFrontDisabled }} />)

      expect(option(FRONT).draggable).toBe(false)
      expect(option(LEATHER).draggable).toBe(true)
    })

    it('ignores a drag from the other Root', async () => {
      const onFirst = vi.fn()
      const onSecond = vi.fn()
      await render(
        <Two
          first={{ rootProps: { allowDrag: true, onValueChange: onFirst } }}
          second={{ rootProps: { allowDrag: true, onValueChange: onSecond } }}
        />,
      )
      const transfer = await startDrag(option(LEATHER))
      transfer.dropEffect = 'move'

      await dragOver(list('target', '-2'), 'end', transfer)
      expect(list('target', '-2')).not.toHaveAttribute('data-drop-target')
      expect(transfer.dropEffect).toBe('none')
      await drop(option(LEATHER), list('target', '-2'), 'end', transfer)

      expect(onSecond).not.toHaveBeenCalled()
      expect(onFirst).not.toHaveBeenCalled()
      expect(shown('target', '-2')).toEqual([])
    })

    it('cancels with Escape, says "Move canceled" and returns focus to the dragged Item', async () => {
      const onValueChange = vi.fn()
      await render(<Draggable rootProps={{ onValueChange }} />)
      const transfer = await startDrag(option(HITCH))
      await dragOver(list('target'), 'end', transfer)
      expect(list('target')).toHaveAttribute('data-drop-target')

      await fireEvent.keyDown(option(HITCH), { key: 'Escape' })
      await fireEvent(
        option(HITCH),
        new DragEvent('dragend', { bubbles: true, dataTransfer: transfer }),
      )
      await settle()

      expect(announced()).toBe('Move canceled')
      expect(option(HITCH)).toHaveFocus()
      expect(root()).not.toHaveAttribute('data-dragging')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('scrolls the List while the drag holds at its bottom edge', async () => {
      await render(<Draggable />)
      expect(list('source').scrollHeight).toBeGreaterThan(list('source').clientHeight)
      expect(list('source').scrollTop).toBe(0)
      const transfer = await startDrag(option(RACK))

      for (let step = 0; step < 5; step += 1) {
        await dragOver(list('source'), 'edge', transfer)
      }

      expect(list('source').scrollTop).toBeGreaterThan(0)
    })

    it('makes no Item draggable without allowDrag', async () => {
      await render(<Chosen />)

      for (const element of screen.getAllByRole('option')) {
        expect(element.draggable).toBe(false)
      }
    })
  })

  describe.skipIf(isJSDOM)('rtl', () => {
    it('moves focus to the previous Item with ArrowRight', async () => {
      const { user } = await render(<Rtl />)
      await focus(option(FRONT))

      await user.keyboard('{ArrowRight}')

      expect(option(LEATHER)).toHaveFocus()
    })

    it('moves with Enter and Delete as in LTR', async () => {
      const { user } = await render(<Rtl />)
      await focus(option(SUNROOF))

      await user.keyboard('{Enter}')
      expect(shown('target')).toEqual([SUNROOF])

      await focus(option(SUNROOF))
      await user.keyboard('{Delete}')
      expect(shown('target')).toEqual([])
      expect(shown('source')).toEqual(ITEMS)
    })

    it('places the Items after a Chosen Item dropped on its left half', async () => {
      await render(
        <Rtl defaultValue={[RACK, SUNROOF]} rootProps={{ allowDrag: true, reorderable: true }} />,
      )

      await dragItem(option(HITCH), option(RACK), 'start', 'x')

      expect(shown('target')).toEqual([RACK, HITCH, SUNROOF])
    })
  })

  describe('unmount', () => {
    describe('with fake timers', () => {
      useWarningClock()

      it('fires nothing after unmount: no warning, no reset handling, no filter status', async () => {
        const outside = outsideForm()
        const onValueChange = vi.fn()
        const actionsRef: { current: any } = { current: null }
        const { unmount } = await render(
          <Unnamed filters rootProps={{ form: 'outside-form', onValueChange, actionsRef }} />,
        )
        await act(async () => {
          actionsRef.current.move('moveAllToTarget')
        })
        expect(onValueChange).toHaveBeenCalledTimes(1)
        await focus(filter('source'))
        await typeQuery(filter('source'), 'rear')
        const region = status()
        unmount()

        await expect(async () => {
          await expect(async () => {
            outside.reset()
            await tick(1000)
          }).not.toErrorDev()
        }).not.toWarnDev()

        expect(onValueChange).toHaveBeenCalledTimes(1)
        expect(region.textContent).toBe('')
      })
    })

    it('works when remounted in Strict Mode', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <React.StrictMode>
          <InForm rootProps={{ onValueChange }} />
        </React.StrictMode>,
      )
      await focus(option(SUNROOF))

      await user.keyboard('{Enter}')
      expect(shown('target')).toEqual([SUNROOF])
      expect(onValueChange).toHaveBeenCalledTimes(1)

      await resetForm(form())
      expect(shown('target')).toEqual([])
      expect(onValueChange).toHaveBeenCalledTimes(2)
    })

    it('leaves the other Root as it was on a reset of one form', async () => {
      const { user } = await render(<Two />)
      await focus(option(SUNROOF))
      await user.keyboard('{Enter}')
      await focus(option(SUNROOF, '-2'))
      await user.keyboard('{Enter}')
      expect(shown('target', '-2')).toEqual([SUNROOF])

      await resetForm(form())

      expect(shown('target')).toEqual([])
      expect(shown('target', '-2')).toEqual([SUNROOF])
      expect(entries(form('-2'))).toEqual([SUNROOF])
    })

    it('says nothing in the other Root’s status for a move in one', async () => {
      const { user } = await render(<Two />)
      await focus(option(SUNROOF))

      await user.keyboard('{Enter}')
      await settle()

      expect(announced()).toBe('Sunroof moved to Chosen')
      expect(announced('-2')).toBe('')
    })

    it('removes the capture keydown listener, so a key on a detached List does nothing', async () => {
      const onValueChange = vi.fn()
      const captured = recordCaptureKeydown()
      cleanups.push(captured.restore)
      const { unmount } = await render(<Basic rootProps={{ onValueChange }} />)
      const lists = [list('source'), list('target')]
      expect(captured.attached(lists)).toBeGreaterThan(0)
      const detached = option(SUNROOF)
      await focus(option(LEATHER))
      expect(await fireEvent.keyDown(option(LEATHER), { key: 'Enter' })).toBe(false)
      expect(onValueChange).toHaveBeenCalledTimes(1)
      unmount()

      expect(
        detached.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
        ),
      ).toBe(true)

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(captured.attached(lists)).toBe(0)
    })

    it('throws and logs nothing when the Root unmounts, mounts and unmounts again', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Toggled rootProps={{ onValueChange }} />)

      await expect(async () => {
        await expect(async () => {
          await user.click(byTestId('toggle'))
          await user.click(byTestId('toggle'))
          await focus(option(SUNROOF))
          await user.keyboard('{Enter}')
          await user.click(byTestId('toggle'))
          await afterTasks()
        }).not.toErrorDev()
      }).not.toWarnDev()

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(screen.queryByTestId('root')).toBe(null)
    })
  })
})
