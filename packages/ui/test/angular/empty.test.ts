import { afterEach, describe, expect, it } from 'vitest'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '../../angular/empty/empty.ts'
import * as styles from '../../styles/empty.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

describe('Empty', () => {
  itRendersParts([
    {
      name: 'Empty',
      imports: [Empty],
      template: `<div uiEmpty class="mt-7"></div>`,
      slot: 'empty',
      tag: 'div',
      className: styles.emptyClassName,
    },
    {
      name: 'EmptyHeader',
      imports: [EmptyHeader],
      template: `<div uiEmptyHeader class="mt-7"></div>`,
      slot: 'empty-header',
      tag: 'div',
      className: styles.emptyHeaderClassName,
    },
    // shadcn's slot for EmptyMedia is `empty-icon`.
    {
      name: 'EmptyMedia',
      imports: [EmptyMedia],
      template: `<div uiEmptyMedia class="mt-7"></div>`,
      slot: 'empty-icon',
      tag: 'div',
      className: cn(styles.emptyMediaVariants()),
    },
    {
      name: 'EmptyTitle',
      imports: [EmptyTitle],
      template: `<div uiEmptyTitle class="mt-7"></div>`,
      slot: 'empty-title',
      tag: 'div',
      className: styles.emptyTitleClassName,
    },
    {
      name: 'EmptyDescription',
      imports: [EmptyDescription],
      template: `<div uiEmptyDescription class="mt-7"></div>`,
      slot: 'empty-description',
      tag: 'div',
      className: styles.emptyDescriptionClassName,
    },
    {
      name: 'EmptyContent',
      imports: [EmptyContent],
      template: `<div uiEmptyContent class="mt-7"></div>`,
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
      const binding = variant ? ` [variant]="'${variant}'"` : ''
      await renderTemplate([EmptyMedia], `<div uiEmptyMedia${binding}></div>`)
      const media = slot('empty-icon')!
      expect(media.getAttribute('data-variant')).toBe(expected)
      expect(classes(media)).toEqual(classesOf(cn(styles.emptyMediaVariants({ variant }))))
      expect(media.classList).toContain(marker)
    },
  )
})
