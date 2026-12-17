import * as React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRenderer, isJSDOM, resetBrowserPointer } from '#test-utils'
import { deferred, describeActionContract, settle } from '../action-contract'
import {
  APPLES,
  BANANAS,
  CHERRIES,
  DATES,
  ELDERBERRIES,
  FRUITS,
  PITCH,
  SortableFixture,
  announced,
  byTestId,
  canceled,
  control,
  dropped,
  focus,
  handle,
  hiddenValues,
  item,
  list,
  move,
  order,
  pick,
  press,
  pressKey,
  realWait,
  root,
  stubPointerCapture,
  useFixtureStyles,
  values,
} from './fixtures'

/** A drag this far is past the middle of the next Item, and not of the one after it. */
const PAST_NEXT = Math.round(PITCH * 1.2)
const APPLES_AT_2 = [BANANAS, APPLES, CHERRIES, DATES, ELDERBERRIES]
const APPLES_AT_3 = [BANANAS, CHERRIES, APPLES, DATES, ELDERBERRIES]
const APPLES_AT_4 = [BANANAS, CHERRIES, DATES, APPLES, ELDERBERRIES]
const DATES_AT_5 = [APPLES, BANANAS, CHERRIES, ELDERBERRIES, DATES]

function Controlled(props: {
  save: (value: unknown[]) => Promise<void>
  update: boolean
  initial?: readonly unknown[]
}) {
  const [value, setValue] = React.useState<readonly unknown[]>(props.initial ?? FRUITS)
  return (
    <SortableFixture
      items={value}
      rootProps={{
        value,
        valueChangeAction: async (next: unknown[]) => {
          await props.save(next)
          if (props.update) setValue(next)
        },
      }}
    />
  )
}

describeActionContract({
  title: '<SortableList.Root /> prop: valueChangeAction',
  actionProp: 'valueChangeAction',
  changeProp: 'onValueChange',
  render: (props) => <SortableFixture rootProps={props} />,
  renderControlled: (props) => <Controlled {...props} />,
  targets: () => [move(APPLES, 'next')],
  root,
  shown: () => order().join(','),
  presses: [0, 0, 0],
  values: [APPLES_AT_2, APPLES_AT_3, APPLES_AT_4],
  shownAfter: [APPLES_AT_2.join(','), APPLES_AT_3.join(','), APPLES_AT_4.join(',')],
  initial: FRUITS.join(','),
  blocked: { disabled: true },
})

/** An action whose runs settle by hand, with the failures it reported. */
function manual() {
  const runs = [deferred(), deferred(), deferred()]
  const valueChangeAction = vi.fn()
  const onActionError = vi.fn()
  valueChangeAction.mockImplementation(() => runs[valueChangeAction.mock.calls.length - 1].promise)
  return { runs, valueChangeAction, onActionError, rootProps: { valueChangeAction, onActionError } }
}

/** Moves the Item one place later with the keys of its Handle. */
async function dropOneLater(name: string) {
  await pick(name)
  await pressKey('ArrowDown')
  await pressKey('Enter')
  await settle()
}

describe('<SortableList.Root /> prop: valueChangeAction, the moves', () => {
  const { render } = createRenderer()
  const cleanups: Array<() => void> = []
  useFixtureStyles()

  afterEach(() => {
    while (cleanups.length > 0) cleanups.pop()!()
  })

  it('runs once at a keyboard drop, not while the Item is grabbed', async () => {
    const { runs, valueChangeAction, rootProps } = manual()
    await render(<SortableFixture rootProps={rootProps} />)

    await pick(APPLES)
    await pressKey('ArrowDown')
    await pressKey('ArrowDown')
    expect(root()).toHaveAttribute('data-sorting')
    expect(valueChangeAction).not.toHaveBeenCalled()

    await pressKey('Enter')
    await settle()
    expect(values(valueChangeAction)).toEqual([APPLES_AT_3])
    expect(valueChangeAction.mock.calls[0][1]).toMatchObject({ item: APPLES, from: 0, to: 2 })
    runs[0].resolve()
    await settle()
    expect(order()).toEqual(APPLES_AT_3)
    expect(valueChangeAction).toHaveBeenCalledTimes(1)
  })

  it('does not run for a canceled grab or a drop in place', async () => {
    const { valueChangeAction, rootProps } = manual()
    await render(<SortableFixture rootProps={rootProps} />)

    await pick(APPLES)
    await pressKey('ArrowDown')
    await pressKey('Escape')
    await settle()
    await pick(APPLES)
    await pressKey('Enter')
    await settle()

    expect(root()).not.toHaveAttribute('data-sorting')
    expect(valueChangeAction).not.toHaveBeenCalled()
  })

  it('marks every part with data-pending and submits the shown order', async () => {
    const { runs, rootProps } = manual()
    await render(<SortableFixture rootProps={rootProps} />)
    const parts = () => [root(), list(), item(DATES), handle(DATES), move(DATES, 'next')]
    const pending = () => parts().map((part) => part.hasAttribute('data-pending'))
    expect(pending()).toEqual([false, false, false, false, false])

    await dropOneLater(APPLES)
    expect(pending()).toEqual([true, true, true, true, true])
    expect(hiddenValues()).toEqual(APPLES_AT_2)

    runs[0].reject(new Error('offline'))
    await settle()
    expect(pending()).toEqual([false, false, false, false, false])
    expect(hiddenValues()).toEqual(FRUITS)
  })

  describe('focus after a rollback', () => {
    it('stays on the Handle of the moved Item', async () => {
      const { runs, rootProps } = manual()
      await render(<SortableFixture rootProps={rootProps} />)
      await dropOneLater(APPLES)
      expect(order()).toEqual(APPLES_AT_2)
      expect(document.activeElement).toBe(handle(APPLES))

      runs[0].reject(new Error('offline'))
      await settle()
      await realWait(50)

      expect(order()).toEqual(FRUITS)
      expect(document.activeElement).toBe(handle(APPLES))
    })

    it('stays on the Handle of an Item moved up', async () => {
      const { runs, rootProps } = manual()
      await render(<SortableFixture rootProps={rootProps} />)
      await pick(BANANAS)
      await pressKey('ArrowUp')
      await pressKey('Enter')
      await settle()
      expect(order()).toEqual(APPLES_AT_2)

      runs[0].reject(new Error('offline'))
      await settle()
      await realWait(50)

      expect(order()).toEqual(FRUITS)
      expect(document.activeElement).toBe(handle(BANANAS))
    })

    it('stays on the MoveButton that made the move', async () => {
      const { runs, rootProps } = manual()
      const { user } = await render(<SortableFixture rootProps={rootProps} />)
      await user.click(move(APPLES, 'next'))
      await settle()
      expect(order()).toEqual(APPLES_AT_2)

      runs[0].reject(new Error('offline'))
      await settle()
      await realWait(50)

      expect(order()).toEqual(FRUITS)
      expect(document.activeElement).toBe(move(APPLES, 'next'))
    })

    it.each([{ name: APPLES }, { name: BANANAS }])(
      'stays on a control inside an Item ($name)',
      async ({ name }) => {
        const { runs, rootProps } = manual()
        await render(<SortableFixture rich rootProps={rootProps} />)
        await dropOneLater(APPLES)
        await focus(control('input', name))

        runs[0].reject(new Error('offline'))
        await settle()
        await realWait(50)

        expect(order()).toEqual(FRUITS)
        expect(document.activeElement).toBe(control('input', name))
      },
    )

    it('is left alone outside the list', async () => {
      const { runs, rootProps } = manual()
      await render(<SortableFixture rootProps={rootProps} />)
      await dropOneLater(APPLES)
      await focus(byTestId('after'))

      runs[0].reject(new Error('offline'))
      await settle()
      await realWait(50)

      expect(order()).toEqual(FRUITS)
      expect(document.activeElement).toBe(byTestId('after'))
    })
  })

  describe('a run that fails during a grab', () => {
    it('keeps the grab, rolls back at the drop and applies the drop to the confirmed order', async () => {
      const { runs, valueChangeAction, onActionError, rootProps } = manual()
      await render(<SortableFixture rootProps={rootProps} />)
      await dropOneLater(APPLES)
      await pick(DATES)
      await pressKey('ArrowDown')

      runs[0].reject(new Error('offline'))
      await settle()

      expect(root()).toHaveAttribute('data-sorting')
      expect(root()).toHaveAttribute('data-pending')
      expect(handle(DATES)).toHaveAttribute('aria-pressed', 'true')
      expect(order()).toEqual(APPLES_AT_2)
      expect(onActionError).not.toHaveBeenCalled()

      await pressKey('Enter')
      await settle()

      expect(onActionError).toHaveBeenCalledTimes(1)
      expect(values(valueChangeAction)).toEqual([APPLES_AT_2, DATES_AT_5])
      expect(order()).toEqual(DATES_AT_5)
      expect(announced()).toBe(dropped(DATES, 5))
      expect(document.activeElement).toBe(handle(DATES))

      runs[1].resolve()
      await settle()
      expect(root()).not.toHaveAttribute('data-pending')
      expect(order()).toEqual(DATES_AT_5)
    })

    it('rolls back when the grab is canceled', async () => {
      const { runs, valueChangeAction, onActionError, rootProps } = manual()
      await render(<SortableFixture rootProps={rootProps} />)
      await dropOneLater(APPLES)
      await pick(BANANAS)
      await pressKey('ArrowDown')
      runs[0].reject(new Error('offline'))
      await settle()
      expect(order()).toEqual(APPLES_AT_2)

      await pressKey('Escape')
      await settle()
      await realWait(50)

      expect(order()).toEqual(FRUITS)
      expect(announced()).toBe(canceled(BANANAS, 2))
      expect(onActionError).toHaveBeenCalledTimes(1)
      expect(valueChangeAction).toHaveBeenCalledTimes(1)
      expect(root()).not.toHaveAttribute('data-pending')
      expect(document.activeElement).toBe(handle(BANANAS))
    })

    it('runs nothing for a drop at the place the Item has in the confirmed order', async () => {
      const { runs, valueChangeAction, rootProps } = manual()
      await render(<SortableFixture rootProps={rootProps} />)
      await dropOneLater(APPLES)
      await pick(APPLES)
      await pressKey('ArrowUp')
      runs[0].reject(new Error('offline'))
      await settle()

      await pressKey('Enter')
      await settle()
      await realWait(50)

      expect(order()).toEqual(FRUITS)
      expect(valueChangeAction).toHaveBeenCalledTimes(1)
      expect(announced()).toBe(dropped(APPLES, 1))
      expect(root()).not.toHaveAttribute('data-pending')
      expect(document.activeElement).toBe(handle(APPLES))
    })

    it('asks canMove about the confirmed order before it applies the drop', async () => {
      const { runs, valueChangeAction, rootProps } = manual()
      const canMove = ({ item: moved, value }: { item: unknown; value: readonly unknown[] }) =>
        moved !== DATES || value[0] === BANANAS
      await render(<SortableFixture rootProps={{ ...rootProps, canMove }} />)
      await dropOneLater(APPLES)
      await pick(DATES)
      await pressKey('ArrowDown')
      runs[0].reject(new Error('offline'))
      await settle()

      await pressKey('Enter')
      await settle()

      expect(order()).toEqual(FRUITS)
      expect(valueChangeAction).toHaveBeenCalledTimes(1)
      expect(announced()).toBe(dropped(DATES, 4))
    })
  })

  it.each([{ controlled: false }, { controlled: true }])(
    'keeps a grab in progress when the pending move is confirmed (controlled: $controlled)',
    async ({ controlled }) => {
      const run = deferred()
      await render(
        controlled ? (
          <Controlled save={() => run.promise} update />
        ) : (
          <SortableFixture rootProps={{ valueChangeAction: () => run.promise }} />
        ),
      )
      await dropOneLater(APPLES)
      await pick(DATES)
      await pressKey('ArrowDown')

      run.resolve()
      await settle()

      expect(root()).not.toHaveAttribute('data-pending')
      expect(root()).toHaveAttribute('data-sorting')
      expect(handle(DATES)).toHaveAttribute('aria-pressed', 'true')
      expect(order()).toEqual(APPLES_AT_2)
    },
  )

  describe.skipIf(isJSDOM)('pointer drags', () => {
    it('runs once at the release, not during the drag or for a canceled one', async () => {
      await resetBrowserPointer()
      cleanups.push(stubPointerCapture().restore)
      const { valueChangeAction, rootProps } = manual()
      await render(<SortableFixture rootProps={rootProps} />)

      const first = await press(handle(APPLES))
      await first.move(0, PAST_NEXT)
      await first.cancel()
      await settle()
      expect(valueChangeAction).not.toHaveBeenCalled()

      const second = await press(handle(APPLES))
      await second.move(0, PAST_NEXT)
      expect(root()).toHaveAttribute('data-sorting')
      expect(valueChangeAction).not.toHaveBeenCalled()
      await second.release()
      await settle()
      expect(values(valueChangeAction)).toEqual([APPLES_AT_2])
    })

    it('keeps a drag in progress when a run fails, and rolls back at the release', async () => {
      await resetBrowserPointer()
      cleanups.push(stubPointerCapture().restore)
      const { runs, valueChangeAction, onActionError, rootProps } = manual()
      await render(<SortableFixture rootProps={rootProps} />)
      await dropOneLater(APPLES)

      const gesture = await press(handle(DATES))
      await gesture.move(0, 20)
      runs[0].reject(new Error('offline'))
      await settle()
      expect(root()).toHaveAttribute('data-sorting')
      expect(item(DATES)).toHaveAttribute('data-dragging')
      expect(order()).toEqual(APPLES_AT_2)
      expect(onActionError).not.toHaveBeenCalled()

      await gesture.move(0, PAST_NEXT)
      expect(item(DATES)).toHaveAttribute('data-dragging')
      await gesture.release()
      await settle()

      expect(onActionError).toHaveBeenCalledTimes(1)
      expect(values(valueChangeAction)).toEqual([APPLES_AT_2, DATES_AT_5])
      expect(order()).toEqual(DATES_AT_5)
    })
  })
})
