import type { ComponentProps } from 'solid-js'
import { afterEach, describe, expect, it } from 'vitest'
import { Button, buttonVariants } from '../../solid/button.tsx'
import { cn } from '../../styles/utils.ts'
import { cleanup, render } from './render.tsx'

afterEach(cleanup)

// One class per option that no other option of the same variant has, so a dropped or swapped
// option shows. The option keys themselves are checked against shadcn in names.test.ts.
const variantMarkers = {
  default: 'bg-primary',
  outline: 'border-border',
  secondary: 'bg-secondary',
  ghost: 'dark:hover:bg-muted/50',
  destructive: 'bg-destructive/10',
  link: 'underline-offset-4',
} as const

const sizeMarkers = {
  default: 'h-9',
  xs: 'h-6',
  sm: 'h-8',
  lg: 'h-10',
  icon: 'size-9',
  'icon-xs': 'size-6',
  'icon-sm': 'size-8',
  'icon-lg': 'size-10',
} as const

async function renderButton(props: ComponentProps<typeof Button>) {
  const container = await render(() => <Button {...props}>Save</Button>)
  return container.querySelector('button')!
}

describe('Button', () => {
  it('renders a native button from @hamur/ui-solid with data-slot="button"', async () => {
    const button = await renderButton({ disabled: true })
    expect(button.getAttribute('data-slot')).toBe('button')
    expect(button.getAttribute('type')).toBe('button')
    // `data-disabled` is set by the Base UI Button, not by the styled part.
    expect(button.hasAttribute('data-disabled')).toBe(true)
  })

  it('uses the default variant and size when none is given', async () => {
    const button = await renderButton({})
    expect(button.className).toBe(cn(buttonVariants({ variant: 'default', size: 'default' })))
    expect(button.classList).toContain('bg-primary')
    expect(button.classList).toContain('h-9')
  })

  it.each(
    Object.entries(variantMarkers).map(([variant, marker]) => ({
      variant: variant as keyof typeof variantMarkers,
      marker,
    })),
  )('variant="$variant" adds $marker', async ({ variant, marker }) => {
    const button = await renderButton({ variant })
    expect(button.className).toBe(cn(buttonVariants({ variant })))
    expect(button.classList).toContain(marker)
    for (const other of Object.values(variantMarkers).filter((m) => m !== marker)) {
      expect(button.classList).not.toContain(other)
    }
  })

  it.each(
    Object.entries(sizeMarkers).map(([size, marker]) => ({
      size: size as keyof typeof sizeMarkers,
      marker,
    })),
  )('size="$size" adds $marker', async ({ size, marker }) => {
    const button = await renderButton({ size })
    expect(button.className).toBe(cn(buttonVariants({ size })))
    expect(button.classList).toContain(marker)
    for (const other of Object.values(sizeMarkers).filter((m) => m !== marker)) {
      expect(button.classList).not.toContain(other)
    }
  })

  it('merges class over the variant classes', async () => {
    const button = await renderButton({ class: 'h-12 custom' })
    expect(button.classList).toContain('h-12')
    expect(button.classList).toContain('custom')
    expect(button.classList).not.toContain('h-9')
  })

  it('passes the render function to the Base UI Button', async () => {
    const container = await render(() => (
      <Button render={(props) => <a href="#save" {...props} />} nativeButton={false}>
        Save
      </Button>
    ))
    const link = container.querySelector('a')!
    expect(link.getAttribute('data-slot')).toBe('button')
    expect(link.getAttribute('role')).toBe('button')
    expect(link.classList).toContain('bg-primary')
  })
})
