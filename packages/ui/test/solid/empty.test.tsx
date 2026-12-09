import { afterEach, describe, expect, it } from 'vitest'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '../../solid/empty.tsx'
import * as styles from '../../styles/empty.ts'
import { cn } from '../../styles/utils.ts'
import { itRendersParts, slot } from './parts.tsx'
import { cleanup, render } from './render.tsx'

afterEach(cleanup)

describe('Empty', () => {
  itRendersParts([
    {
      name: 'Empty',
      Component: Empty,
      slot: 'empty',
      tag: 'div',
      className: styles.emptyClassName,
    },
    {
      name: 'EmptyHeader',
      Component: EmptyHeader,
      slot: 'empty-header',
      tag: 'div',
      className: styles.emptyHeaderClassName,
    },
    // shadcn's slot for EmptyMedia is `empty-icon`.
    {
      name: 'EmptyMedia',
      Component: EmptyMedia,
      slot: 'empty-icon',
      tag: 'div',
      className: cn(styles.emptyMediaVariants()),
    },
    {
      name: 'EmptyTitle',
      Component: EmptyTitle,
      slot: 'empty-title',
      tag: 'div',
      className: styles.emptyTitleClassName,
    },
    {
      name: 'EmptyDescription',
      Component: EmptyDescription,
      slot: 'empty-description',
      tag: 'div',
      className: styles.emptyDescriptionClassName,
    },
    {
      name: 'EmptyContent',
      Component: EmptyContent,
      slot: 'empty-content',
      tag: 'div',
      className: styles.emptyContentClassName,
    },
  ])

  it.each([
    { variant: undefined, expected: 'default', marker: 'bg-transparent' },
    { variant: 'icon' as const, expected: 'icon', marker: 'bg-muted' },
  ])(
    'EmptyMedia variant=$variant sets data-variant="$expected" and adds $marker',
    async ({ variant, expected, marker }) => {
      await render(() => <EmptyMedia variant={variant} />)
      const media = slot('empty-icon')!
      expect(media.getAttribute('data-variant')).toBe(expected)
      expect(media.className).toBe(cn(styles.emptyMediaVariants({ variant })))
      expect(media.classList).toContain(marker)
    },
  )
})
