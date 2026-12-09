import { h, nextTick, shallowRef } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { badgeVariants as sharedBadgeVariants } from '../../styles/badge.ts'
import { cn } from '../../styles/utils.ts'
import { Badge, badgeVariants } from '../../vue/badge'
import { unmountAll } from './mount.ts'
import { itRendersParts, render, slot } from './parts.ts'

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
  itRendersParts([
    {
      name: 'Badge',
      Component: Badge,
      slot: 'badge',
      tag: 'span',
      className: cn(badgeVariants({ variant: 'default' })),
    },
  ])

  it('re-exports the shared badgeVariants', () => {
    expect(badgeVariants).toBe(sharedBadgeVariants)
  })

  it('gets data-slot and data-variant from the useRender state of @hamur/ui-vue', async () => {
    await render(() => h(Badge, { variant: 'secondary' }, () => 'New'))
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
    await render(() => h(Badge, { variant }, () => 'New'))
    const badge = slot('badge')!
    expect(badge.className).toBe(cn(badgeVariants({ variant })))
    expect(badge.classList).toContain(marker)
    for (const other of Object.values(variantMarkers).filter((m) => m !== marker)) {
      expect(badge.classList).not.toContain(other)
    }
  })

  it('renders the render element with its own props merged', async () => {
    await render(() =>
      h(
        Badge,
        { variant: 'outline', render: h('a', { href: '#inbox', class: 'ml-1' }) },
        () => 'Inbox',
      ),
    )
    const link = slot('badge')!
    expect(link.tagName).toBe('A')
    expect(link.getAttribute('href')).toBe('#inbox')
    expect(link.classList).toContain('border-border')
    expect(link.classList).toContain('ml-1')
    expect(link.textContent).toBe('Inbox')
  })

  it('passes attributes and listeners to the element', async () => {
    const onClick = vi.fn()
    await render(() => h(Badge, { title: 'Unread', onClick }, () => '3'))
    const badge = slot('badge')!
    expect(badge.getAttribute('title')).toBe('Unread')
    badge.click()
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('renders again when its variant changes', async () => {
    const variant = shallowRef<'default' | 'destructive'>('default')
    await render(() => h(Badge, { variant: variant.value }, () => 'New'))
    variant.value = 'destructive'
    await nextTick()
    const badge = slot('badge')!
    expect(badge.getAttribute('data-variant')).toBe('destructive')
    expect(badge.className).toBe(cn(badgeVariants({ variant: 'destructive' })))
  })
})
