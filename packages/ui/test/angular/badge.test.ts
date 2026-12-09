import { afterEach, describe, expect, it } from 'vitest'
import { Badge, badgeVariants } from '../../angular/badge/badge.ts'
import { badgeVariants as sharedBadgeVariants } from '../../styles/badge.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

// One class per option that no other option has; the keys are checked against shadcn in
// test/react/names.test.ts.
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
      imports: [Badge],
      template: `<span uiBadge class="mt-7">New</span>`,
      slot: 'badge',
      tag: 'span',
      className: cn(badgeVariants({ variant: 'default' })),
    },
  ])

  it('gets data-slot and data-variant from the useRender state of @hamur/ui-angular', async () => {
    await renderTemplate([Badge], `<span uiBadge [variant]="'secondary'">New</span>`)
    const badge = slot('badge')!
    expect(badge.getAttribute('data-variant')).toBe('secondary')
  })

  it.each(
    Object.entries(variantMarkers).map(([variant, marker]) => ({
      variant: variant as keyof typeof variantMarkers,
      marker,
    })),
  )('variant="$variant" adds $marker', async ({ variant, marker }) => {
    await renderTemplate([Badge], `<span uiBadge [variant]="'${variant}'">New</span>`)
    const badge = slot('badge')!
    expect(classes(badge)).toEqual(classesOf(cn(badgeVariants({ variant }))))
    expect(badge.classList).toContain(marker)
    for (const other of Object.values(variantMarkers).filter((m) => m !== marker)) {
      expect(badge.classList).not.toContain(other)
    }
  })

  it('styles the element the template writes, keeping its attributes and merging class', async () => {
    await renderTemplate(
      [Badge],
      `<a uiBadge [variant]="'outline'" href="#inbox" class="ml-1 h-8">Inbox</a>`,
    )
    const link = slot('badge')!
    expect(link.tagName).toBe('A')
    expect(link.getAttribute('href')).toBe('#inbox')
    expect(link.classList).toContain('border-border')
    expect(link.classList).toContain('ml-1')
    // `cn` drops the badge's h-5 for the later h-8.
    expect(link.classList).toContain('h-8')
    expect(link.classList).not.toContain('h-5')
  })
})
