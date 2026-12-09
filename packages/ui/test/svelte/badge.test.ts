import { afterEach, describe, expect, it } from 'vitest'
import { badgeVariants as sharedBadgeVariants } from '../../styles/badge.ts'
import { cn } from '../../styles/utils.ts'
import { Badge, badgeVariants } from '../../svelte/badge'
import RenderFixture from './fixtures/RenderFixture.svelte'
import { mount, unmountAll } from './mount.ts'
import { content, itRendersParts, slot } from './parts.ts'

afterEach(unmountAll)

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
  it('re-exports the shared badgeVariants', () => {
    expect(badgeVariants).toBe(sharedBadgeVariants)
  })

  itRendersParts([
    {
      name: 'Badge',
      Component: Badge,
      slot: 'badge',
      tag: 'span',
      className: cn(badgeVariants({ variant: 'default' })),
    },
  ])

  it('gets data-slot and data-variant from the useRender state of @hamur/ui-svelte', async () => {
    await mount(Badge, { variant: 'secondary', children: content('New') })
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
    await mount(Badge, { variant })
    const badge = slot('badge')!
    expect(badge.className).toBe(cn(badgeVariants({ variant })))
    expect(badge.classList).toContain(marker)
    for (const other of Object.values(variantMarkers).filter((m) => m !== marker)) {
      expect(badge.classList).not.toContain(other)
    }
  })

  it('renders the render snippet with the badge props and its own', async () => {
    await mount(RenderFixture, { part: 'badge' })
    const link = slot('badge')!
    expect(link.tagName).toBe('A')
    expect(link.getAttribute('href')).toBe('#inbox')
    expect(link.getAttribute('data-variant')).toBe('outline')
    expect(link.classList).toContain('border-border')
    expect(link.textContent!.trim()).toBe('Inbox')
  })
})
