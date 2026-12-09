import { describe, expect, it, vi } from 'vitest'

export interface Mounted {
  container: HTMLElement
  update(props: Record<string, unknown>): Promise<void>
  flush(): Promise<void>
  unmount(): void
}

export interface Harness {
  /** Renders `<Switch.Root {...props}><Switch.Thumb data-testid="thumb" /></Switch.Root>`. */
  switch(props?: Record<string, unknown>, wrapInLabel?: boolean): Promise<Mounted>
}

export function defineSwitchSuite(harness: Harness) {
  const parts = (mounted: Mounted) => ({
    root: mounted.container.querySelector('[role="switch"]') as HTMLElement,
    thumb: mounted.container.querySelector('[data-testid="thumb"]') as HTMLElement,
    input: mounted.container.querySelector('input[type="checkbox"]') as HTMLInputElement,
  })
  const click = async (mounted: Mounted, element: HTMLElement) => {
    element.click()
    await mounted.flush()
  }

  describe('Switch behavior', () => {
    it('renders the accessible structure', async () => {
      const mounted = await harness.switch()
      const { root, input } = parts(mounted)
      expect(root.tagName).toBe('SPAN')
      expect(root.getAttribute('aria-checked')).toBe('false')
      expect(root.getAttribute('tabindex')).toBe('0')
      expect(root.hasAttribute('data-unchecked')).toBe(true)
      expect(input.getAttribute('aria-hidden')).toBe('true')
      expect(input.tabIndex).toBe(-1)
      mounted.unmount()
    })

    it('toggles and shares state with the thumb', async () => {
      const onCheckedChange = vi.fn()
      const mounted = await harness.switch({ onCheckedChange })
      const { root, thumb, input } = parts(mounted)
      await click(mounted, root)
      expect(root.getAttribute('aria-checked')).toBe('true')
      expect(thumb.hasAttribute('data-checked')).toBe(true)
      expect(input.checked).toBe(true)
      expect(onCheckedChange).toHaveBeenCalledTimes(1)
      expect(onCheckedChange.mock.calls[0][0]).toBe(true)
      expect(onCheckedChange.mock.calls[0][1].reason).toBe('none')
      mounted.unmount()
    })

    it('supports a canceled change', async () => {
      const mounted = await harness.switch({
        onCheckedChange: (_: boolean, details: { cancel(): void }) => details.cancel(),
      })
      const { root, input } = parts(mounted)
      await click(mounted, root)
      expect(root.getAttribute('aria-checked')).toBe('false')
      expect(input.checked).toBe(false)
      mounted.unmount()
    })

    it('stays put when controlled until the prop changes', async () => {
      const mounted = await harness.switch({ checked: false })
      const { root, input } = parts(mounted)
      await click(mounted, root)
      expect(root.getAttribute('aria-checked')).toBe('false')
      expect(input.checked).toBe(false)
      await mounted.update({ checked: true })
      expect(root.getAttribute('aria-checked')).toBe('true')
      mounted.unmount()
    })

    it.each([
      { name: 'disabled', attribute: 'data-disabled' },
      { name: 'readOnly', attribute: 'data-readonly' },
    ])('ignores clicks when $name', async ({ name, attribute }) => {
      const onCheckedChange = vi.fn()
      const mounted = await harness.switch({ [name]: true, onCheckedChange })
      const { root } = parts(mounted)
      expect(root.hasAttribute(attribute)).toBe(true)
      await click(mounted, root)
      expect(onCheckedChange).not.toHaveBeenCalled()
      expect(root.getAttribute('aria-checked')).toBe('false')
      mounted.unmount()
    })

    it('keeps a read-only switch checked when clicked inside a label', async () => {
      const mounted = await harness.switch({ readOnly: true, defaultChecked: true }, true)
      const { root, input } = parts(mounted)
      root.click()
      await mounted.flush()
      await Promise.resolve()
      expect(input.checked).toBe(true)
      expect(root.getAttribute('aria-checked')).toBe('true')
      mounted.unmount()
    })

    it('activates with Space on keyup', async () => {
      const mounted = await harness.switch()
      const { root } = parts(mounted)
      root.dispatchEvent(
        new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }),
      )
      root.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true, cancelable: true }))
      await mounted.flush()
      expect(root.getAttribute('aria-checked')).toBe('true')
      mounted.unmount()
    })

    it('submits uncheckedValue while off', async () => {
      const mounted = await harness.switch({ name: 'n', uncheckedValue: 'off', value: 'on' })
      const hidden = () => mounted.container.querySelector('input[type="hidden"]')
      expect(hidden()?.getAttribute('value')).toBe('off')
      await click(mounted, parts(mounted).root)
      expect(hidden()).toBe(null)
      expect(parts(mounted).input.value).toBe('on')
      mounted.unmount()
    })

    it('moves focus from the hidden input to the root', async () => {
      const mounted = await harness.switch()
      const { root, input } = parts(mounted)
      input.focus()
      expect(document.activeElement).toBe(root)
      mounted.unmount()
    })
  })
}
