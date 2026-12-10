import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { Button, ButtonDataAttributes } from '../../src/button'
import { describeConformance } from './describeConformance'
import { render, screen } from './helpers'

describe('<Button />', () => {
  describeConformance(
    (props) => h(Button, props),
    () => ({ refInstanceof: window.HTMLButtonElement, button: true }),
  )

  it('renders a native button of type button', async () => {
    await render(() => h(Button, null, () => 'Go'))
    const button = screen.getByRole('button', { name: 'Go' })
    expect(button.tagName).toBe('BUTTON')
    expect(button).toHaveAttribute('type', 'button')
  })

  describe('prop: disabled', () => {
    it('disables a native button and marks it with data-disabled', async () => {
      const onClick = vi.fn()
      const { user } = await render(() => h(Button, { disabled: true, onClick }))
      const button = screen.getByRole('button')
      expect(button).toBeDisabled()
      expect(button).toHaveAttribute(ButtonDataAttributes.disabled)
      await user.click(button)
      expect(onClick).not.toHaveBeenCalled()
    })
  })

  describe('prop: focusableWhenDisabled', () => {
    it('keeps a disabled native button focusable with aria-disabled', async () => {
      await render(() => h(Button, { disabled: true, focusableWhenDisabled: true }))
      const button = screen.getByRole('button')
      expect(button).not.toHaveAttribute('disabled')
      expect(button).toHaveAttribute('aria-disabled', 'true')
      expect(button).toHaveAttribute('tabindex', '0')
    })
  })

  describe('prop: nativeButton', () => {
    it('applies button semantics to a custom element and clicks it from the keyboard', async () => {
      const onClick = vi.fn()
      const { user } = await render(() =>
        h(Button, { nativeButton: false, render: h('span'), onClick }, () => 'Save'),
      )
      const button = screen.getByRole('button', { name: 'Save' })
      expect(button.tagName).toBe('SPAN')
      expect(button).toHaveAttribute('tabindex', '0')
      await user.keyboard('[Tab]')
      await user.keyboard('[Enter]')
      await user.keyboard('[Space]')
      expect(onClick).toHaveBeenCalledTimes(2)
    })

    it('logs when the element does not match the prop', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => {})
      try {
        await render(() => h(Button, { nativeButton: false }))
        expect(error).toHaveBeenCalledWith(expect.stringContaining('expected a non-<button>'))
      } finally {
        error.mockRestore()
      }
    })
  })
})
