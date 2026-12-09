import { describe, expect, it, vi } from 'vitest'
import { h, ref } from 'vue'
import { Accordion } from '../src/accordion'
import { render, screen } from './upstream/helpers'

function accordion(rootProps: Record<string, unknown> = {}) {
  return () =>
    h(Accordion.Root, rootProps, () => [
      h(Accordion.Item, { value: 'a' }, () => [
        h(Accordion.Header, null, () =>
          h(Accordion.Trigger, { 'data-testid': 'trigger-a' }, () => 'A'),
        ),
        h(Accordion.Panel, { 'data-testid': 'panel-a' }, () => 'Panel A'),
      ]),
      h(Accordion.Item, { value: 'b' }, () => [
        h(Accordion.Header, null, () =>
          h(Accordion.Trigger, { 'data-testid': 'trigger-b' }, () => 'B'),
        ),
        h(Accordion.Panel, { 'data-testid': 'panel-b' }, () => 'Panel B'),
      ]),
    ])
}

describe('Accordion (Vue)', () => {
  it('links the trigger and the panel and opens the default item', async () => {
    await render(accordion({ defaultValue: ['a'] }))
    const trigger = screen.getByTestId('trigger-a')
    const panel = screen.getByTestId('panel-a')
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(trigger).toHaveAttribute('aria-controls', panel.id)
    expect(panel).toHaveAttribute('role', 'region')
    expect(panel).toHaveAttribute('aria-labelledby', trigger.id)
    expect(panel).toHaveAttribute('data-index', '0')
    expect(screen.getByTestId('trigger-b')).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByTestId('panel-b')).toBeNull()
  })

  it('opens one item at a time by default and supports v-model:value', async () => {
    const value = ref<string[]>(['a'])
    const onValueChange = vi.fn()
    const { user } = await render(
      accordion({
        value: value.value,
        onValueChange,
        'onUpdate:value': (next: string[]) => {
          value.value = next
        },
      }),
    )
    await user.click(screen.getByTestId('trigger-b'))
    expect(value.value).toEqual(['b'])
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toEqual(['b'])
    expect(onValueChange.mock.calls[0][1].reason).toBe('trigger-press')
  })

  it('keeps several items open with multiple', async () => {
    const { user } = await render(accordion({ multiple: true }))
    await user.click(screen.getByTestId('trigger-a'))
    await user.click(screen.getByTestId('trigger-b'))
    expect(screen.getByTestId('panel-a')).toBeVisible()
    expect(screen.getByTestId('panel-b')).toBeVisible()
  })

  it('does not open an item whose value change the parent rejects', async () => {
    const { user } = await render(accordion({ value: [] }))
    await user.click(screen.getByTestId('trigger-a'))
    expect(screen.getByTestId('trigger-a')).toHaveAttribute('aria-expanded', 'false')
  })

  it('does not open an item whose change is canceled', async () => {
    const { user } = await render(
      accordion({
        onValueChange: (_value: string[], details: { cancel(): void }) => details.cancel(),
      }),
    )
    await user.click(screen.getByTestId('trigger-a'))
    expect(screen.getByTestId('trigger-a')).toHaveAttribute('aria-expanded', 'false')
  })

  it('reports an item change before the value change', async () => {
    const calls: string[] = []
    const { user } = await render(() =>
      h(Accordion.Root, { onValueChange: () => calls.push('root') }, () =>
        h(Accordion.Item, { value: 'a', onOpenChange: () => calls.push('item') }, () => [
          h(Accordion.Header, null, () =>
            h(Accordion.Trigger, { 'data-testid': 'trigger-a' }, () => 'A'),
          ),
          h(Accordion.Panel, null, () => 'Panel A'),
        ]),
      ),
    )
    await user.click(screen.getByTestId('trigger-a'))
    expect(calls).toEqual(['item', 'root'])
  })

  it('handles two clicks of one task against the latest value', async () => {
    await render(accordion({ multiple: true }))
    const a = screen.getByTestId('trigger-a')
    const b = screen.getByTestId('trigger-b')

    // No await in between: the second press must see the value the first one committed.
    a.click()
    b.click()
    await Promise.resolve()
    await new Promise((resolve) => {
      setTimeout(resolve, 0)
    })
    expect(a).toHaveAttribute('aria-expanded', 'true')
    expect(b).toHaveAttribute('aria-expanded', 'true')
  })

  it('disables the triggers of a disabled root and item', async () => {
    await render(() =>
      h(Accordion.Root, { disabled: true }, () =>
        h(Accordion.Item, { value: 'a' }, () =>
          h(Accordion.Header, null, () =>
            h(Accordion.Trigger, { 'data-testid': 'trigger-a' }, () => 'A'),
          ),
        ),
      ),
    )
    expect(screen.getByTestId('trigger-a')).toBeDisabled()
    expect(screen.getByTestId('trigger-a')).toHaveAttribute('data-disabled')
  })

  it('keeps a closed panel mounted with keepMounted', async () => {
    await render(() =>
      h(Accordion.Root, { keepMounted: true }, () =>
        h(Accordion.Item, { value: 'a' }, () => [
          h(Accordion.Header, null, () => h(Accordion.Trigger, null, () => 'A')),
          h(Accordion.Panel, { 'data-testid': 'panel-a' }, () => 'Panel A'),
        ]),
      ),
    )
    expect(screen.getByTestId('panel-a')).toHaveAttribute('hidden')
  })
})
