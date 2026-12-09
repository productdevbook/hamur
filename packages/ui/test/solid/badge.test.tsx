import { createSignal } from 'solid-js'
import { afterEach, describe, expect, it } from 'vitest'
import { Badge } from '../../solid/badge.tsx'
import { badgeVariants } from '../../styles/badge.ts'
import { cn } from '../../styles/utils.ts'
import { itRendersParts, slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

// One class per option that no other option has; the keys are checked against shadcn in
// names.test.ts.
const variantMarkers = {
  default: 'bg-primary',
  secondary: 'bg-secondary',
  destructive: 'bg-destructive/10',
  outline: 'border-border',
  ghost: 'dark:hover:bg-muted/50',
  link: 'underline-offset-4',
} as const

describe('Badge', () => {
  itRendersParts([
    {
      name: 'Badge',
      Component: Badge,
      slot: 'badge',
      tag: 'span',
      className: cn(badgeVariants({ variant: 'default' })),
    },
  ])

  it('gets data-slot and data-variant from the useRender state of @hamur/ui-solid', async () => {
    await render(() => <Badge variant="secondary">New</Badge>)
    const badge = slot('badge')!
    expect(badge.getAttribute('data-variant')).toBe('secondary')
    expect(badge.textContent).toBe('New')
  })

  it.each(
    Object.entries(variantMarkers).map(([variant, marker]) => ({
      variant: variant as keyof typeof variantMarkers,
      marker,
    })),
  )('variant="$variant" adds $marker', async ({ variant, marker }) => {
    await render(() => <Badge variant={variant}>New</Badge>)
    const badge = slot('badge')!
    expect(badge.className).toBe(cn(badgeVariants({ variant })))
    expect(badge.classList).toContain(marker)
    for (const other of Object.values(variantMarkers).filter((m) => m !== marker)) {
      expect(badge.classList).not.toContain(other)
    }
  })

  it('follows a variant that changes after mounting', async () => {
    const [variant, setVariant] = createSignal<'default' | 'outline'>('default')
    await render(() => <Badge variant={variant()}>New</Badge>)
    const badge = slot('badge')!
    expect(badge.getAttribute('data-variant')).toBe('default')
    await interact(() => setVariant('outline'))
    expect(badge.getAttribute('data-variant')).toBe('outline')
    expect(badge.className).toBe(cn(badgeVariants({ variant: 'outline' })))
  })

  it('renders the render function with the badge props spread on it', async () => {
    await render(() => (
      <Badge variant="outline" render={(props) => <a href="#inbox" {...props} />}>
        Inbox
      </Badge>
    ))
    const link = slot('badge')!
    expect(link.tagName).toBe('A')
    expect(link.getAttribute('href')).toBe('#inbox')
    expect(link.classList).toContain('border-border')
    expect(link.textContent).toBe('Inbox')
  })

  it('passes ref to the element', async () => {
    let element: HTMLElement | null = null
    await render(() => <Badge ref={(el) => (element = el)}>New</Badge>)
    expect(element).toBe(slot('badge'))
  })
})
