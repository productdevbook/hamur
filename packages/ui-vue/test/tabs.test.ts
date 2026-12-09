import { describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { Tabs } from '../src/tabs'
import { isJSDOM, render, screen } from './upstream/helpers'

function keydown(target: Element, key: string) {
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
}

function tabs(props: Record<string, unknown> = {}, listProps: Record<string, unknown> = {}) {
  return () =>
    h(Tabs.Root, props, () => [
      h(Tabs.List, listProps, () => [
        h(Tabs.Tab, { value: 'a', 'data-testid': 'tab-a' }, () => 'A'),
        h(Tabs.Tab, { value: 'b', 'data-testid': 'tab-b' }, () => 'B'),
        h(Tabs.Tab, { value: 'c', 'data-testid': 'tab-c' }, () => 'C'),
      ]),
      h(Tabs.Panel, { value: 'a', 'data-testid': 'panel-a' }, () => 'Panel A'),
      h(Tabs.Panel, { value: 'b', 'data-testid': 'panel-b' }, () => 'Panel B'),
      h(Tabs.Panel, { value: 'c', 'data-testid': 'panel-c' }, () => 'Panel C'),
    ])
}

describe('Tabs (Vue)', () => {
  it('links the tabs and the panels and shows the selected one', async () => {
    await render(tabs({ defaultValue: 'b' }))
    expect(screen.getByRole('tablist')).toBeInTheDocument()
    const tab = screen.getByTestId('tab-b')
    expect(tab).toHaveAttribute('aria-selected', 'true')
    expect(tab).toHaveAttribute('data-active')
    expect(screen.getByTestId('tab-a')).toHaveAttribute('aria-selected', 'false')
    const panel = screen.getByRole('tabpanel')
    expect(panel).toHaveTextContent('Panel B')
    expect(panel).toHaveAttribute('aria-labelledby', tab.id)
    expect(tab).toHaveAttribute('aria-controls', panel.id)
    expect(screen.queryByTestId('panel-a')).toBeNull()
  })

  it('supports v-model:value and reports the activation direction', async () => {
    const value = ref('a')
    const onValueChange = vi.fn()
    const { user } = await render(() =>
      h(
        Tabs.Root,
        {
          value: value.value,
          onValueChange,
          'onUpdate:value': (next: string) => {
            value.value = next
          },
        },
        () => [
          h(Tabs.List, null, () => [
            h(Tabs.Tab, { value: 'a', 'data-testid': 'tab-a' }),
            h(Tabs.Tab, { value: 'b', 'data-testid': 'tab-b' }),
          ]),
          h(Tabs.Panel, { value: 'a' }),
          h(Tabs.Panel, { value: 'b' }),
        ],
      ),
    )

    await user.click(screen.getByTestId('tab-b'))
    expect(value.value).toBe('b')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('b')
    // jsdom has no layout: every tab sits at the same position.
    expect(onValueChange.mock.calls[0][1].activationDirection).toBe(isJSDOM ? 'none' : 'right')
    expect(screen.getByTestId('tab-b')).toHaveAttribute('aria-selected', 'true')
  })

  it('does not change a controlled value the parent rejects', async () => {
    const { user } = await render(tabs({ value: 'a' }))
    await user.click(screen.getByTestId('tab-b'))
    expect(screen.getByTestId('tab-a')).toHaveAttribute('aria-selected', 'true')
  })

  it('moves focus with the arrow keys, Home and End, and activates with Enter', async () => {
    const { user } = await render(tabs({ defaultValue: 'a' }))
    await user.tab()
    expect(screen.getByTestId('tab-a')).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('tab-b')).toHaveFocus()
    expect(screen.getByTestId('tab-a')).toHaveAttribute('aria-selected', 'true')
    await user.keyboard('{End}')
    expect(screen.getByTestId('tab-c')).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('tab-a')).toHaveFocus()
    await user.keyboard('{ArrowRight}{Enter}')
    expect(screen.getByTestId('tab-b')).toHaveAttribute('aria-selected', 'true')
  })

  it('activates the tab that arrow keys focus with activateOnFocus', async () => {
    const { user } = await render(tabs({ defaultValue: 'a' }, { activateOnFocus: true }))
    await user.tab()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('tab-b')).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Panel B')
  })

  it('handles back-to-back arrow keys of one task against the latest state', async () => {
    const onValueChange = vi.fn()
    await render(tabs({ defaultValue: 'a', onValueChange }, { activateOnFocus: true }))
    const a = screen.getByTestId('tab-a')
    a.focus()
    onValueChange.mockClear()

    // No await in between: each key must see the index the previous one set.
    keydown(a, 'ArrowRight')
    keydown(a, 'ArrowRight')
    await Promise.resolve()
    await nextTick()
    expect(screen.getByTestId('tab-c')).toHaveFocus()
    expect(screen.getByTestId('tab-c')).toHaveAttribute('aria-selected', 'true')
  })

  it('selects the first enabled tab and reports it when no default value is given', async () => {
    const onValueChange = vi.fn()
    await render(() =>
      h(Tabs.Root, { onValueChange }, () => [
        h(Tabs.List, null, () => [
          h(Tabs.Tab, { value: 'a', disabled: true, 'data-testid': 'tab-a' }),
          h(Tabs.Tab, { value: 'b', 'data-testid': 'tab-b' }),
        ]),
        h(Tabs.Panel, { value: 'b' }),
      ]),
    )
    await nextTick()
    expect(screen.getByTestId('tab-b')).toHaveAttribute('aria-selected', 'true')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('b')
    expect(onValueChange.mock.calls[0][1].reason).toBe('initial')
  })

  it('keeps a panel mounted when keepMounted is set', async () => {
    await render(() =>
      h(Tabs.Root, { defaultValue: 'a' }, () => [
        h(Tabs.List, null, () => [h(Tabs.Tab, { value: 'a' }), h(Tabs.Tab, { value: 'b' })]),
        h(Tabs.Panel, { value: 'a' }, () => 'Panel A'),
        h(Tabs.Panel, { value: 'b', keepMounted: true, 'data-testid': 'kept' }, () => 'Panel B'),
      ]),
    )
    const kept = screen.getByTestId('kept')
    expect(kept).toHaveAttribute('hidden')
    expect(kept).toHaveAttribute('data-hidden')
  })

  it('renders the indicator as a presentational element while a tab is selected', async () => {
    await render(() =>
      h(Tabs.Root, { defaultValue: 'a' }, () =>
        h(Tabs.List, null, () => [
          h(Tabs.Tab, { value: 'a' }),
          h(Tabs.Indicator, { 'data-testid': 'indicator' }),
        ]),
      ),
    )
    expect(screen.getByTestId('indicator')).toHaveAttribute('role', 'presentation')
  })
})
