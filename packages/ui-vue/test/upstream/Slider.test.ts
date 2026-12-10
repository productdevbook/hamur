import { describe, expect, it, vi } from 'vitest'
import { Teleport, defineComponent, h, ref } from 'vue'
import { fireEvent as domFireEvent, within } from '@testing-library/dom'
import { Field } from '../../src/field'
import { Slider } from '../../src/slider'
import { flush, render, screen } from './helpers'

function slider(rootProps: Record<string, unknown> = {}, thumbProps: Record<string, unknown> = {}) {
  return h(Slider.Root, rootProps, () =>
    h(Slider.Control, { 'data-testid': 'control' }, () =>
      h(Slider.Track, null, () => [h(Slider.Indicator), h(Slider.Thumb, thumbProps)]),
    ),
  )
}

/**
 * Translations of upstream tests the neutral run cannot execute (`sliderHarness`): the
 * assertions are upstream's.
 */
describe('<Slider /> (translated upstream tests)', () => {
  it('focuses the thumb in its shadow root when the outer document has a matching ID', async () => {
    const host = document.createElement('div')
    const shadowRoot = host.attachShadow({ mode: 'open' })
    const container = document.createElement('div')
    shadowRoot.appendChild(container)
    document.body.appendChild(host)

    try {
      const { user, unmount } = await render(() => [
        h('input', { 'aria-label': 'Unrelated control' }),
        h(Teleport, { to: container }, [
          h(Field.Root, null, () =>
            h(Slider.Root, { defaultValue: 50 }, () => [
              h(Slider.Label, null, () => 'Volume'),
              h(Slider.Control, null, () => h(Slider.Thumb)),
            ]),
          ),
        ]),
      ])

      try {
        const thumb = within(container).getByRole('slider', { name: 'Volume' })
        const unrelatedControl = screen.getByRole('textbox', { name: 'Unrelated control' })
        expect(thumb.id).not.toBe('')
        unrelatedControl.id = thumb.id

        await user.click(within(container).getByText('Volume'))

        expect(shadowRoot.activeElement).toBe(thumb)
        expect(unrelatedControl).not.toHaveFocus()
      } finally {
        unmount()
      }
    } finally {
      host.remove()
    }
  })

  it('focuses a thumb in the light DOM from a label in a shadow root', async () => {
    const host = document.createElement('div')
    const shadowRoot = host.attachShadow({ mode: 'open' })
    const container = document.createElement('div')
    shadowRoot.appendChild(container)
    document.body.appendChild(host)

    try {
      const { user, unmount } = await render(() =>
        h(Field.Root, null, () =>
          h(Slider.Root, { defaultValue: 50 }, () => [
            h(Teleport, { to: container }, [h(Slider.Label, null, () => 'Volume')]),
            h(Slider.Control, null, () => [
              h('input', { 'aria-label': 'Unrelated range', type: 'range' }),
              h(Slider.Thumb),
            ]),
          ]),
        ),
      )

      try {
        await user.click(within(container).getByText('Volume'))

        expect(screen.getAllByRole('slider')[1]).toHaveFocus()
      } finally {
        unmount()
      }
    } finally {
      host.remove()
    }
  })
})

describe('<Slider /> (live state)', () => {
  it('steps from the latest value when keys arrive in one task', async () => {
    const onValueChange = vi.fn()
    await render(() => slider({ defaultValue: 10, onValueChange }))
    const input = screen.getByRole<HTMLInputElement>('slider')
    input.focus()

    domFireEvent.keyDown(input, { key: 'ArrowRight' })
    domFireEvent.keyDown(input, { key: 'ArrowRight' })
    domFireEvent.keyDown(input, { key: 'ArrowRight' })

    expect(onValueChange.mock.calls.map((call) => call[0])).toEqual([11, 12, 13])
    await flush()
    expect(input).toHaveValue('13')
  })

  it('steps a controlled value from the latest value before the parent rendered', async () => {
    const value = ref(10)
    const Controlled = defineComponent(
      () => () =>
        slider({
          value: value.value,
          onValueChange: (next: number) => {
            value.value = next
          },
        }),
    )
    await render(() => h(Controlled))
    const input = screen.getByRole<HTMLInputElement>('slider')
    input.focus()

    domFireEvent.keyDown(input, { key: 'ArrowRight' })
    domFireEvent.keyDown(input, { key: 'ArrowRight' })

    expect(value.value).toBe(12)
    await flush()
    expect(input).toHaveValue('12')
  })

  it('shows the controlled value again when the parent rejects a change', async () => {
    const Controlled = defineComponent(() => () => slider({ value: 10, onValueChange() {} }))
    await render(() => h(Controlled))
    const input = screen.getByRole<HTMLInputElement>('slider')

    input.value = '40'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()

    expect(input).toHaveValue('10')
  })

  it('does not apply a change twice when a canceled one is repeated', async () => {
    const onValueChange = vi.fn((_value: number, details: { cancel(): void }) => details.cancel())
    await render(() => slider({ defaultValue: 10, onValueChange }))
    const input = screen.getByRole<HTMLInputElement>('slider')
    input.focus()

    domFireEvent.keyDown(input, { key: 'ArrowRight' })
    domFireEvent.keyDown(input, { key: 'ArrowRight' })

    expect(onValueChange.mock.calls.map((call) => call[0])).toEqual([11, 11])
    await flush()
    expect(input).toHaveValue('10')
  })
})
