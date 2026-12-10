import { describe, expect, it, vi } from 'vitest'
import { Composite } from '@base-ui/react/composite'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { createRenderer } from '#test-utils'
import { Group, cells, focus, item, press, tabStops } from './fixtures'

const SKIPPED = { disabled: true, focusableWhenDisabled: false }

/**
 * Three columns, eight items:
 *
 *     1 2 3
 *     4 5 6
 *     7 8
 */
const EIGHT = cells(8)

function cell(label: string) {
  return (
    <Composite.Item data-testid={`item-${label}`} role="gridcell">
      {label}
    </Composite.Item>
  )
}

/** Rows of different lengths from `role="row"` ancestors. */
function Rows() {
  return (
    <Composite.Root data-testid="root" role="grid" cols={3}>
      <div role="row">
        {cell('a')}
        {cell('b')}
        {cell('c')}
      </div>
      <div role="row">{cell('d')}</div>
      <div role="row">
        {cell('e')}
        {cell('f')}
      </div>
    </Composite.Root>
  )
}

/**
 * Composite.Root with `cols`: rows and columns, `itemSizes` and `dense`, `role="row"` rows, disabled
 * cells, the wraps and `onLoop`, Home and End, the guards and RTL in a grid. Decisions 9 to 11 and
 * the "Keyboard" and Neutral test suite sections (group 16) of `docs/design/log/composite.md`.
 */
describe('<Composite.Root cols />', () => {
  const { render } = createRenderer()

  it('keeps the column on Up and Down', async () => {
    await render(<Group labels={EIGHT} rootProps={{ cols: 3 }} />)
    await focus(item('2'))
    expect(await press('ArrowDown')).toBe(false)
    expect(item('5')).toHaveFocus()
    await press('ArrowDown')
    expect(item('8')).toHaveFocus()
    expect(await press('ArrowUp')).toBe(false)
    expect(item('5')).toHaveFocus()
    expect(tabStops()).toEqual(['5'])
  })

  it('clamps a move into the short last row to its last cell', async () => {
    await render(<Group labels={EIGHT} rootProps={{ cols: 3, loopFocus: false }} />)
    await focus(item('6'))
    expect(await press('ArrowDown')).toBe(false)
    expect(item('8')).toHaveFocus()
  })

  it('moves within the row on Left and Right with both', async () => {
    await render(<Group labels={EIGHT} rootProps={{ cols: 3, loopFocus: false }} />)
    await focus(item('1'))
    expect(await press('ArrowRight')).toBe(false)
    expect(item('2')).toHaveFocus()
    await press('ArrowRight')
    expect(item('3')).toHaveFocus()
    expect(await press('ArrowRight')).toBe(true)
    expect(item('3')).toHaveFocus()
    await press('ArrowLeft')
    expect(item('2')).toHaveFocus()
  })

  it('moves through the flat order on Left and Right with horizontal, by row on Up and Down', async () => {
    await render(<Group labels={EIGHT} rootProps={{ cols: 3, orientation: 'horizontal' }} />)
    await focus(item('3'))
    expect(await press('ArrowRight')).toBe(false)
    expect(item('4')).toHaveFocus()
    expect(await press('ArrowDown')).toBe(false)
    expect(item('7')).toHaveFocus()
  })

  it('leaves Left and Right to the page with vertical, moving by row on Up and Down', async () => {
    await render(<Group labels={EIGHT} rootProps={{ cols: 3, orientation: 'vertical' }} />)
    await focus(item('2'))
    expect(await press('ArrowRight')).toBe(true)
    expect(await press('ArrowLeft')).toBe(true)
    expect(item('2')).toHaveFocus()
    expect(await press('ArrowDown')).toBe(false)
    expect(item('5')).toHaveFocus()
  })

  it('spans cells with itemSizes', async () => {
    await render(
      <Group
        labels={cells(5)}
        rootProps={{
          cols: 3,
          itemSizes: [
            { width: 2, height: 1 },
            { width: 1, height: 1 },
            { width: 1, height: 1 },
            { width: 1, height: 1 },
            { width: 1, height: 1 },
          ],
        }}
      />,
    )
    // 1 1 2
    // 3 4 5
    await focus(item('1'))
    await press('ArrowDown')
    expect(item('3')).toHaveFocus()
    await focus(item('1'))
    await press('ArrowRight')
    expect(item('2')).toHaveFocus()
    await focus(item('4'))
    await press('ArrowUp')
    expect(item('1')).toHaveFocus()
  })

  it.each([
    {
      name: 'packs a later item into an earlier gap with dense',
      dense: true,
      right: '3',
      down: '2',
    },
    { name: 'leaves the gap empty without dense', dense: false, right: '1', down: '2' },
  ])('$name', async ({ dense, right, down }) => {
    await render(
      <Group
        labels={cells(3)}
        rootProps={{
          cols: 2,
          dense,
          loopFocus: false,
          itemSizes: [
            { width: 1, height: 1 },
            { width: 2, height: 1 },
            { width: 1, height: 1 },
          ],
        }}
      />,
    )
    // dense:  1 3 / 2 2      not dense:  1 . / 2 2 / 3 .
    await focus(item('1'))
    await press('ArrowRight')
    expect(item(right)).toHaveFocus()
    await focus(item('1'))
    await press('ArrowDown')
    expect(item(down)).toHaveFocus()
  })

  it('reads rows of different lengths from role="row" ancestors', async () => {
    await render(<Rows />)
    await focus(item('c'))
    await press('ArrowDown')
    expect(item('d')).toHaveFocus()
    await press('ArrowDown')
    expect(item('e')).toHaveFocus()
    await focus(item('f'))
    await press('ArrowUp')
    expect(item('d')).toHaveFocus()
  })

  it('skips a disabled cell in the column', async () => {
    await render(<Group labels={cells(9)} rootProps={{ cols: 3 }} itemProps={{ 5: SKIPPED }} />)
    await focus(item('2'))
    await press('ArrowDown')
    expect(item('8')).toHaveFocus()
  })

  it('wraps within the row and the column with loopFocus', async () => {
    await render(<Group labels={EIGHT} rootProps={{ cols: 3 }} />)
    await focus(item('3'))
    expect(await press('ArrowRight')).toBe(false)
    expect(item('1')).toHaveFocus()
    await focus(item('4'))
    await press('ArrowLeft')
    expect(item('6')).toHaveFocus()
    await focus(item('8'))
    await press('ArrowDown')
    expect(item('2')).toHaveFocus()
    await press('ArrowUp')
    expect(item('8')).toHaveFocus()
  })

  it('does not wrap without loopFocus', async () => {
    await render(<Group labels={EIGHT} rootProps={{ cols: 3, loopFocus: false }} />)
    await focus(item('8'))
    expect(await press('ArrowDown')).toBe(true)
    expect(item('8')).toHaveFocus()
    await focus(item('1'))
    expect(await press('ArrowLeft')).toBe(true)
    expect(await press('ArrowUp')).toBe(true)
    expect(item('1')).toHaveFocus()
  })

  it('calls onLoop on a row wrap and lands on the next row’s first cell it returns', async () => {
    const onLoop = vi.fn((_event: KeyboardEvent, prev: number) => prev + 1)
    await render(<Group labels={EIGHT} rootProps={{ cols: 3, onLoop }} />)
    await focus(item('3'))
    expect(await press('ArrowRight')).toBe(false)
    expect(onLoop).toHaveBeenCalledTimes(1)
    const [event, prev, next] = onLoop.mock.calls[0]
    expect(event).toBeInstanceOf(KeyboardEvent)
    expect(event.key).toBe('ArrowRight')
    expect(prev).toBe(2)
    expect(next).toBe(0)
    expect(item('4')).toHaveFocus()
    expect(tabStops()).toEqual(['4'])
  })

  it('calls onLoop on a column wrap', async () => {
    const onLoop = vi.fn((_event: KeyboardEvent, _prev: number, next: number) => next)
    await render(<Group labels={EIGHT} rootProps={{ cols: 3, onLoop }} />)
    await focus(item('8'))
    await press('ArrowDown')
    expect(onLoop).toHaveBeenCalledTimes(1)
    expect(onLoop.mock.calls[0].slice(1)).toEqual([7, 1])
    expect(item('2')).toHaveFocus()
  })

  it('moves to the first and last cell with Home and End', async () => {
    await render(<Group labels={EIGHT} rootProps={{ cols: 3, enableHomeAndEndKeys: true }} />)
    await focus(item('5'))
    expect(await press('End')).toBe(false)
    expect(item('8')).toHaveFocus()
    expect(await press('Home')).toBe(false)
    expect(item('1')).toHaveFocus()
  })

  it('does not handle Control with Home or End', async () => {
    await render(<Group labels={EIGHT} rootProps={{ cols: 3, enableHomeAndEndKeys: true }} />)
    await focus(item('5'))
    expect(await press('Home', { ctrlKey: true })).toBe(true)
    expect(await press('End', { ctrlKey: true })).toBe(true)
    expect(item('5')).toHaveFocus()
  })

  it('ignores an arrow with an unlisted modifier held', async () => {
    await render(<Group labels={EIGHT} rootProps={{ cols: 3 }} />)
    await focus(item('2'))
    expect(await press('ArrowDown', { shiftKey: true })).toBe(true)
    expect(await press('ArrowRight', { altKey: true })).toBe(true)
    expect(item('2')).toHaveFocus()
  })

  it('leaves the arrows to a text field cell with the caret inside its text', async () => {
    await render(
      <Composite.Root data-testid="root" cols={2}>
        <Composite.Item data-testid="item-1">1</Composite.Item>
        <Composite.Item data-testid="item-2" render={<input type="text" defaultValue="abc" />} />
        <Composite.Item data-testid="item-3">3</Composite.Item>
        <Composite.Item data-testid="item-4">4</Composite.Item>
      </Composite.Root>,
    )
    const field = item('2') as HTMLInputElement
    await focus(field)
    field.setSelectionRange(1, 1)
    expect(await press('ArrowDown')).toBe(true)
    expect(await press('ArrowLeft')).toBe(true)
    expect(field).toHaveFocus()
  })

  it('swaps Left and Right in rtl, not Up and Down', async () => {
    await render(
      <DirectionProvider direction="rtl">
        <Group labels={EIGHT} rootProps={{ cols: 3 }} />
      </DirectionProvider>,
    )
    await focus(item('1'))
    await press('ArrowLeft')
    expect(item('2')).toHaveFocus()
    await press('ArrowRight')
    expect(item('1')).toHaveFocus()
    await press('ArrowDown')
    expect(item('4')).toHaveFocus()
  })

  it('moves nothing and has no tab stop when every cell is skipped', async () => {
    const labels = cells(4)
    await render(
      <Group
        labels={labels}
        rootProps={{ cols: 2 }}
        itemProps={Object.fromEntries(labels.map((label) => [label, SKIPPED]))}
      />,
    )
    expect(tabStops()).toEqual([])
    for (const key of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) {
      expect(await press(key, {}, item('1'))).toBe(true)
    }
    expect(tabStops()).toEqual([])
  })
})
