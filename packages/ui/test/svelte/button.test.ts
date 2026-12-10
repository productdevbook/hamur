import '@testing-library/jest-dom/vitest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { buttonVariants as sharedButtonVariants } from '../../styles/button.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../../svelte/button'
import ButtonFixture from './fixtures/ButtonFixture.svelte'
import ButtonLinkFixture from './fixtures/ButtonLinkFixture.svelte'
import { mount, unmountAll } from './mount.ts'

afterEach(unmountAll)

async function renderButton(props: Record<string, unknown> = {}, text = 'Save') {
  const host = await mount(ButtonFixture, { props, text })
  return host.firstElementChild as HTMLElement
}

describe('Button', () => {
  it('re-exports the shared buttonVariants', () => {
    expect(buttonVariants).toBe(sharedButtonVariants)
  })

  it('renders a Base UI button with data-slot and the default variant classes', async () => {
    const button = await renderButton()
    expect(button.tagName).toBe('BUTTON')
    expect(button).toHaveAttribute('type', 'button')
    expect(button).toHaveAttribute('data-slot', 'button')
    expect(button.className).toBe(cn(buttonVariants({ variant: 'default', size: 'default' })))
    expect(button).toHaveTextContent('Save')
  })

  it.each(
    (['default', 'outline', 'secondary', 'ghost', 'destructive', 'link'] as const).map(
      (variant) => ({ variant }),
    ),
  )('applies variant="$variant"', async ({ variant }) => {
    const button = await renderButton({ variant })
    expect(button.className).toBe(cn(buttonVariants({ variant })))
  })

  it.each(
    (['default', 'xs', 'sm', 'lg', 'icon', 'icon-xs', 'icon-sm', 'icon-lg'] as const).map(
      (size) => ({ size }),
    ),
  )('applies size="$size"', async ({ size }) => {
    const button = await renderButton({ size })
    expect(button.className).toBe(cn(buttonVariants({ size })))
  })

  it('merges a class with cn, the later class winning a conflict', async () => {
    const button = await renderButton({ class: 'h-12 custom' })
    expect(button).toHaveClass('h-12', 'custom', 'inline-flex')
    expect(button).not.toHaveClass('h-9')
  })

  it('passes Base UI props and listeners to the part', async () => {
    const onclick = vi.fn()
    const enabled = await renderButton({ onclick, 'aria-label': 'Save it' })
    expect(enabled).toHaveAttribute('aria-label', 'Save it')
    enabled.click()
    expect(onclick).toHaveBeenCalledTimes(1)

    unmountAll()
    const disabled = await renderButton({ onclick, disabled: true })
    expect(disabled).toBeDisabled()
    expect(disabled).toHaveAttribute('data-disabled', '')
    disabled.click()
    expect(onclick).toHaveBeenCalledTimes(1)
  })

  it('renders another element through the render snippet, keeping the classes', async () => {
    const host = await mount(ButtonLinkFixture)
    const link = host.firstElementChild as HTMLElement
    expect(link.tagName).toBe('A')
    expect(link).toHaveAttribute('href', '#docs')
    expect(link).toHaveAttribute('data-slot', 'button')
    expect(link.className).toBe(cn(buttonVariants({ variant: 'link' })))
    expect(link).toHaveTextContent('Docs')
  })
})
