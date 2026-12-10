import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { Toggle, ToggleDataAttributes } from '../../src/toggle'
import { ToggleGroup } from '../../src/toggle-group'
import { describeConformance } from './describeConformance'
import { render, screen } from './helpers'

describe('<Toggle />', () => {
  describeConformance(
    (props) => h(Toggle, props),
    () => ({ refInstanceof: window.HTMLButtonElement, testRenderPropWith: 'button', button: true }),
  )

  describe('pressed state', () => {
    it('controlled', async () => {
      const { setProps } = await render(
        (props: { pressed: boolean }) => h(Toggle, { pressed: props.pressed }),
        { pressed: false },
      )
      const button = screen.getByRole('button')
      expect(button).toHaveAttribute('aria-pressed', 'false')
      expect(button).not.toHaveAttribute(ToggleDataAttributes.pressed)

      await setProps({ pressed: true })
      expect(button).toHaveAttribute('aria-pressed', 'true')
      expect(button).toHaveAttribute(ToggleDataAttributes.pressed)
    })

    it('controlled: a click does not change the state by itself', async () => {
      const onPressedChange = vi.fn()
      const { user } = await render(() => h(Toggle, { pressed: false, onPressedChange }))
      const button = screen.getByRole('button')
      await user.click(button)
      expect(onPressedChange).toHaveBeenCalledTimes(1)
      expect(button).toHaveAttribute('aria-pressed', 'false')
    })

    it('uncontrolled', async () => {
      const { user } = await render(() => h(Toggle, { defaultPressed: false }))
      const button = screen.getByRole('button')
      expect(button).toHaveAttribute('aria-pressed', 'false')
      await user.click(button)
      expect(button).toHaveAttribute('aria-pressed', 'true')
      await user.click(button)
      expect(button).toHaveAttribute('aria-pressed', 'false')
    })
  })

  describe('prop: onPressedChange', () => {
    it('is called when the pressed state changes', async () => {
      const onPressedChange = vi.fn()
      const { user } = await render(() => h(Toggle, { onPressedChange }))
      await user.click(screen.getByRole('button'))
      expect(onPressedChange).toHaveBeenCalledTimes(1)
      expect(onPressedChange.mock.calls[0][0]).toBe(true)
    })

    it('does not change the pressed state when the event is canceled', async () => {
      const { user } = await render(() =>
        h(Toggle, {
          onPressedChange: (_pressed: boolean, details: { cancel(): void }) => details.cancel(),
        }),
      )
      const button = screen.getByRole('button')
      await user.click(button)
      expect(button).toHaveAttribute('aria-pressed', 'false')
    })
  })

  describe('prop: disabled', () => {
    it('disables the component', async () => {
      const onPressedChange = vi.fn()
      const { user } = await render(() => h(Toggle, { disabled: true, onPressedChange }))
      const button = screen.getByRole('button')
      expect(button).toBeDisabled()
      expect(button).toHaveAttribute(ToggleDataAttributes.disabled)
      expect(button).toHaveAttribute('aria-pressed', 'false')
      await user.click(button)
      expect(onPressedChange).not.toHaveBeenCalled()
      expect(button).toHaveAttribute('aria-pressed', 'false')
    })
  })

  it('ignores the type and form attributes', async () => {
    await render(() => h(Toggle, { type: 'submit', form: 'x' }))
    const button = screen.getByRole('button')
    expect(button).toHaveAttribute('type', 'button')
    expect(button).not.toHaveAttribute('form')
  })

  describe('prop: render', () => {
    // A Vue render function receives Vue's prop names: `tabindex`, where React's is `tabIndex`.
    it('should pass composite props', async () => {
      const renderSpy = vi.fn()

      await render(() =>
        h(ToggleGroup, { defaultValue: ['left'] }, () =>
          h(Toggle, {
            value: 'left',
            render: (props: Record<string, unknown>) => {
              renderSpy(props)
              return h('button', { type: 'button', ...props })
            },
          }),
        ),
      )

      expect(renderSpy.mock.lastCall?.[0]).toHaveProperty('tabindex', 0)
    })
  })
})
