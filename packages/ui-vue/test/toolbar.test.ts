import { describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { Toggle } from '../src/toggle'
import { ToggleGroup } from '../src/toggle-group'
import { Toolbar } from '../src/toolbar'
import { render, screen } from './upstream/helpers'

function keydown(target: Element, key: string) {
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
}

describe('Toolbar (Vue)', () => {
  it('renders the toolbar semantics and the opposite separator orientation', async () => {
    await render(() =>
      h(Toolbar.Root, { orientation: 'vertical' }, () => [
        h(Toolbar.Button, { 'data-testid': 'one' }),
        h(Toolbar.Separator, { 'data-testid': 'separator' }),
      ]),
    )
    const root = screen.getByRole('toolbar')
    expect(root).toHaveAttribute('aria-orientation', 'vertical')
    expect(root).toHaveAttribute('data-orientation', 'vertical')
    expect(screen.getByTestId('separator')).toHaveAttribute('aria-orientation', 'horizontal')
  })

  it('disables its items and groups, but not links', async () => {
    await render(() =>
      h(Toolbar.Root, { disabled: true }, () => [
        h(Toolbar.Button, { 'data-testid': 'button' }),
        h(Toolbar.Group, { 'data-testid': 'group' }, () =>
          h(Toolbar.Button, { 'data-testid': 'grouped' }),
        ),
        h(Toolbar.Link, { 'data-testid': 'link', href: '#' }),
      ]),
    )
    expect(screen.getByTestId('button')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('group')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('grouped')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('link')).not.toHaveAttribute('data-disabled')
  })

  it('skips a disabled item that is not focusable when disabled', async () => {
    const { user } = await render(() =>
      h(Toolbar.Root, null, () => [
        h(Toolbar.Button, { 'data-testid': 'one' }),
        h(Toolbar.Button, { 'data-testid': 'two', disabled: true, focusableWhenDisabled: false }),
        h(Toolbar.Button, { 'data-testid': 'three' }),
      ]),
    )
    await user.tab()
    expect(screen.getByTestId('one')).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('three')).toHaveFocus()
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByTestId('one')).toHaveFocus()
  })

  it('visits a disabled item that stays focusable', async () => {
    const { user } = await render(() =>
      h(Toolbar.Root, null, () => [
        h(Toolbar.Button, { 'data-testid': 'one' }),
        h(Toolbar.Button, { 'data-testid': 'two', disabled: true }),
      ]),
    )
    await user.tab()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('two')).toHaveFocus()
  })

  it('updates the skipped items when an item becomes disabled', async () => {
    const disabled = ref(false)
    const { user } = await render(() =>
      h(Toolbar.Root, null, () => [
        h(Toolbar.Button, { 'data-testid': 'one' }),
        h(Toolbar.Button, {
          'data-testid': 'two',
          disabled: disabled.value,
          focusableWhenDisabled: false,
        }),
        h(Toolbar.Button, { 'data-testid': 'three' }),
      ]),
    )
    await user.tab()
    disabled.value = true
    await nextTick()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('three')).toHaveFocus()
  })

  it('handles back-to-back arrow keys of one task against the latest state', async () => {
    await render(() =>
      h(Toolbar.Root, null, () => [
        h(Toolbar.Button, { 'data-testid': 'one' }),
        h(Toolbar.Button, { 'data-testid': 'two' }),
        h(Toolbar.Button, { 'data-testid': 'three' }),
        h(Toolbar.Button, { 'data-testid': 'four' }),
      ]),
    )
    const one = screen.getByTestId('one')
    one.focus()
    expect(one).toHaveFocus()

    // No await in between: each key must see the index the previous one set.
    keydown(one, 'ArrowRight')
    keydown(one, 'ArrowRight')
    keydown(one, 'ArrowRight')
    await Promise.resolve()
    expect(screen.getByTestId('four')).toHaveFocus()
  })

  it('does not move roving focus when a registered item re-renders', async () => {
    const count = ref(0)
    const { user } = await render(() =>
      h(Toolbar.Root, null, () => [
        h(Toolbar.Button, { 'data-testid': 'one' }, () => `one ${count.value}`),
        h(Toolbar.Button, { 'data-testid': 'two' }),
      ]),
    )
    await user.tab()
    await user.keyboard('{ArrowRight}')
    count.value += 1
    await nextTick()
    expect(screen.getByTestId('two')).toHaveFocus()
    expect(screen.getByTestId('two')).toHaveAttribute('tabindex', '0')
    expect(screen.getByTestId('one')).toHaveAttribute('tabindex', '-1')
  })

  it('takes the toggles of a toggle group as its own items', async () => {
    const { user } = await render(() =>
      h(Toolbar.Root, null, () => [
        h(Toolbar.Button, { 'data-testid': 'button' }),
        h(ToggleGroup, null, () => [
          h(Toggle, { value: 'a', 'data-testid': 'a' }),
          h(Toggle, { value: 'b', 'data-testid': 'b' }),
        ]),
      ]),
    )
    await user.tab()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('a')).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('b')).toHaveFocus()
    await user.keyboard(' ')
    expect(screen.getByTestId('b')).toHaveAttribute('aria-pressed', 'true')
  })
})
