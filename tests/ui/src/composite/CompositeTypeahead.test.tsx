import { describe, expect, it, vi } from 'vitest'
import { Composite } from '@base-ui/react/composite'
import { createRenderer } from '#test-utils'
import { screen } from '@mui/internal-test-utils'
import { Group, focus, item, press, reasons, tabStops } from './fixtures'

const SKIPPED = { disabled: true, focusableWhenDisabled: false }

/** No label repeats its first letter, so a repeated first letter cycles. */
const FRUITS = ['Banana', 'Apple', 'Apricot', 'Cherry', 'Pear']

/**
 * Composite.Root `typeahead` and Composite.Item `label`: matching by text content and by label,
 * cycling, the reset, Space, modifiers, text fields, disabled items and blur. Decisions 27 and 28
 * and the Neutral test suite section (group 17) of `docs/design/log/composite.md`.
 */
describe('<Composite.Root typeahead />', () => {
  const { render, clock } = createRenderer()

  it('is off by default and leaves letters to the page', async () => {
    await render(<Group labels={FRUITS} />)
    await focus(item('Banana'))
    expect(await press('c')).toBe(true)
    expect(item('Banana')).toHaveFocus()
    expect(tabStops()).toEqual(['Banana'])
  })

  it('moves to the item whose text starts with the letter, reporting keyboard', async () => {
    const onHighlightedIndexChange = vi.fn()
    await render(
      <Group labels={FRUITS} rootProps={{ typeahead: true, onHighlightedIndexChange }} />,
    )
    await focus(item('Banana'))
    expect(await press('c')).toBe(false)
    expect(item('Cherry')).toHaveFocus()
    expect(tabStops()).toEqual(['Cherry'])
    expect(onHighlightedIndexChange).toHaveBeenCalledTimes(1)
    expect(onHighlightedIndexChange.mock.calls[0][0]).toBe(3)
    expect(onHighlightedIndexChange.mock.calls[0][1].reason).toBe('keyboard')
    expect(onHighlightedIndexChange.mock.calls[0][1].event.key).toBe('c')
    expect(onHighlightedIndexChange.mock.calls[0][1].trigger).toBe(item('Cherry'))
  })

  it('matches the label prop instead of the text content', async () => {
    await render(
      <Group
        labels={FRUITS}
        rootProps={{ typeahead: true }}
        itemProps={{ Cherry: { label: 'Zest' } }}
      />,
    )
    await focus(item('Banana'))
    expect(await press('z')).toBe(false)
    expect(item('Cherry')).toHaveFocus()
    await focus(item('Banana'))
    expect(await press('c')).toBe(true)
    expect(item('Banana')).toHaveFocus()
  })

  it('leaves a letter that matches nothing to the page', async () => {
    const onHighlightedIndexChange = vi.fn()
    await render(
      <Group labels={FRUITS} rootProps={{ typeahead: true, onHighlightedIndexChange }} />,
    )
    await focus(item('Banana'))
    expect(await press('q')).toBe(true)
    expect(item('Banana')).toHaveFocus()
    expect(onHighlightedIndexChange).not.toHaveBeenCalled()
  })

  it('cycles through the items that start with a repeated first letter', async () => {
    await render(<Group labels={FRUITS} rootProps={{ typeahead: true }} />)
    await focus(item('Banana'))
    await press('a')
    expect(item('Apple')).toHaveFocus()
    await press('a')
    expect(item('Apricot')).toHaveFocus()
    await press('a')
    expect(item('Apple')).toHaveFocus()
  })

  describe('reset', () => {
    clock.withFakeTimers()

    it.each([
      { name: 'starts a new search after 500 ms', wait: 600, expected: 'Pear' },
      { name: 'continues the search within 500 ms', wait: 100, expected: 'Apple' },
    ])('$name', async ({ wait, expected }) => {
      await render(<Group labels={FRUITS} rootProps={{ typeahead: true }} />)
      await focus(item('Banana'))
      await press('a')
      expect(item('Apple')).toHaveFocus()
      await clock.tickAsync(wait)
      await press('p')
      expect(item(expected)).toHaveFocus()
    })
  })

  it('leaves Space to the page outside a session', async () => {
    await render(<Group labels={FRUITS} rootProps={{ typeahead: true }} />)
    await focus(item('Banana'))
    expect(await press(' ')).toBe(true)
    expect(item('Banana')).toHaveFocus()
  })

  it('consumes Space inside a session', async () => {
    await render(<Group labels={FRUITS} rootProps={{ typeahead: true }} />)
    await focus(item('Banana'))
    await press('a')
    expect(item('Apple')).toHaveFocus()
    expect(await press(' ')).toBe(false)
    expect(item('Apple')).toHaveFocus()
  })

  it.each([
    { name: 'Control', init: { ctrlKey: true } },
    { name: 'Meta', init: { metaKey: true } },
    { name: 'Alt', init: { altKey: true } },
  ])('ignores a letter with $name held', async ({ init }) => {
    await render(<Group labels={FRUITS} rootProps={{ typeahead: true }} />)
    await focus(item('Banana'))
    expect(await press('c', init)).toBe(true)
    expect(item('Banana')).toHaveFocus()
  })

  it('matches a letter typed with Shift, whatever modifierKeys says', async () => {
    await render(<Group labels={FRUITS} rootProps={{ typeahead: true }} />)
    await focus(item('Banana'))
    expect(await press('C', { shiftKey: true })).toBe(false)
    expect(item('Cherry')).toHaveFocus()
  })

  it('ignores letters typed in a text input inside the Root', async () => {
    const onHighlightedIndexChange = vi.fn()
    await render(
      <Composite.Root
        data-testid="root"
        typeahead
        onHighlightedIndexChange={onHighlightedIndexChange}
      >
        <Composite.Item data-testid="item-field" label="cherry" render={<input type="text" />} />
        <Composite.Item data-testid="item-Cherry">Cherry</Composite.Item>
      </Composite.Root>,
    )
    await focus(item('field'))
    expect(await press('c')).toBe(true)
    expect(item('field')).toHaveFocus()
    expect(onHighlightedIndexChange).not.toHaveBeenCalled()
  })

  it('matches a disabled item that stays focusable', async () => {
    await render(
      <Group
        labels={FRUITS}
        rootProps={{ typeahead: true }}
        itemProps={{ Cherry: { disabled: true } }}
      />,
    )
    await focus(item('Banana'))
    expect(await press('c')).toBe(false)
    expect(item('Cherry')).toHaveFocus()
  })

  it('does not match a skipped item', async () => {
    await render(
      <Group labels={FRUITS} rootProps={{ typeahead: true }} itemProps={{ Cherry: SKIPPED }} />,
    )
    await focus(item('Banana'))
    expect(await press('c')).toBe(true)
    expect(item('Banana')).toHaveFocus()
  })

  it.each([
    { name: 'ends the session when focus leaves the Root', leave: true, expected: 'Pear' },
    { name: 'keeps the session while focus stays in the Root', leave: false, expected: 'Apple' },
  ])('$name', async ({ leave, expected }) => {
    const onHighlightedIndexChange = vi.fn()
    await render(
      <Group labels={FRUITS} around rootProps={{ typeahead: true, onHighlightedIndexChange }} />,
    )
    await focus(item('Banana'))
    await press('a')
    expect(item('Apple')).toHaveFocus()
    if (leave) {
      await focus(screen.getByTestId('after'))
      await focus(item('Apple'))
    }
    await press('p')
    expect(item(expected)).toHaveFocus()
    expect(reasons(onHighlightedIndexChange).every((reason) => reason === 'keyboard')).toBe(true)
  })
})
