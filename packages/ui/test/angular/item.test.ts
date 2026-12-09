import { afterEach, describe, expect, it } from 'vitest'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemFooter,
  ItemGroup,
  ItemHeader,
  ItemMedia,
  ItemSeparator,
  ItemTitle,
} from '../../angular/item/item.ts'
import * as styles from '../../styles/item.ts'
import { separatorClassName } from '../../styles/separator.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

describe('Item', () => {
  itRendersParts([
    {
      name: 'Item',
      imports: [Item],
      template: `<div uiItem class="mt-7"></div>`,
      slot: 'item',
      tag: 'div',
      className: cn(styles.itemVariants()),
    },
    {
      name: 'ItemGroup',
      imports: [ItemGroup],
      template: `<div uiItemGroup class="mt-7"></div>`,
      slot: 'item-group',
      tag: 'div',
      className: styles.itemGroupClassName,
    },
    {
      name: 'ItemSeparator',
      imports: [ItemSeparator],
      template: `<div uiItemSeparator class="mt-7"></div>`,
      slot: 'item-separator',
      tag: 'div',
      className: cn(separatorClassName, styles.itemSeparatorClassName),
    },
    {
      name: 'ItemMedia',
      imports: [ItemMedia],
      template: `<div uiItemMedia class="mt-7"></div>`,
      slot: 'item-media',
      tag: 'div',
      className: cn(styles.itemMediaVariants()),
    },
    {
      name: 'ItemContent',
      imports: [ItemContent],
      template: `<div uiItemContent class="mt-7"></div>`,
      slot: 'item-content',
      tag: 'div',
      className: styles.itemContentClassName,
    },
    {
      name: 'ItemTitle',
      imports: [ItemTitle],
      template: `<div uiItemTitle class="mt-7"></div>`,
      slot: 'item-title',
      tag: 'div',
      className: styles.itemTitleClassName,
    },
    {
      name: 'ItemDescription',
      imports: [ItemDescription],
      template: `<p uiItemDescription class="mt-7"></p>`,
      slot: 'item-description',
      tag: 'p',
      className: styles.itemDescriptionClassName,
    },
    {
      name: 'ItemActions',
      imports: [ItemActions],
      template: `<div uiItemActions class="mt-7"></div>`,
      slot: 'item-actions',
      tag: 'div',
      className: styles.itemActionsClassName,
    },
    {
      name: 'ItemHeader',
      imports: [ItemHeader],
      template: `<div uiItemHeader class="mt-7"></div>`,
      slot: 'item-header',
      tag: 'div',
      className: styles.itemHeaderClassName,
    },
    {
      name: 'ItemFooter',
      imports: [ItemFooter],
      template: `<div uiItemFooter class="mt-7"></div>`,
      slot: 'item-footer',
      tag: 'div',
      className: styles.itemFooterClassName,
    },
  ])

  it.each([
    {
      variant: 'default' as const,
      size: 'default' as const,
      markers: ['border-transparent', 'px-4'],
    },
    { variant: 'outline' as const, size: 'sm' as const, markers: ['border-border', 'px-3'] },
    { variant: 'muted' as const, size: 'xs' as const, markers: ['bg-muted/50', 'px-2.5'] },
  ])(
    'variant="$variant" size="$size" sets data-variant and data-size from the useRender state',
    async ({ variant, size, markers }) => {
      await renderTemplate([Item], `<div uiItem [variant]="'${variant}'" [size]="'${size}'"></div>`)
      const item = slot('item')!
      expect(item.getAttribute('data-variant')).toBe(variant)
      // ItemGroup's gap and ItemMedia's image size read data-size.
      expect(item.getAttribute('data-size')).toBe(size)
      expect(classes(item)).toEqual(classesOf(cn(styles.itemVariants({ variant, size }))))
      for (const marker of markers) {
        expect(item.classList).toContain(marker)
      }
    },
  )

  it('styles the element the template writes with the item classes', async () => {
    await renderTemplate([Item], `<a uiItem href="#profile" [variant]="'outline'"></a>`)
    const item = slot('item')!
    expect(item.tagName).toBe('A')
    expect(item.getAttribute('href')).toBe('#profile')
    expect(item.classList).toContain('border-border')
  })

  it('makes ItemGroup a list and ItemSeparator a horizontal Base UI separator', async () => {
    await renderTemplate(
      [ItemGroup, Item, ItemSeparator],
      `<div uiItemGroup><div uiItem></div><div uiItemSeparator></div></div>`,
    )
    expect(slot('item-group')!.getAttribute('role')).toBe('list')
    const separator = slot('item-separator')!
    expect(separator.getAttribute('role')).toBe('separator')
    expect(separator.getAttribute('data-orientation')).toBe('horizontal')
  })

  it.each([
    { variant: undefined, expected: 'default', marker: 'bg-transparent' },
    { variant: 'icon' as const, expected: 'icon', marker: "[&_svg:not([class*='size-'])]:size-4" },
    { variant: 'image' as const, expected: 'image', marker: 'size-10' },
  ])(
    'ItemMedia variant=$variant sets data-variant="$expected" and adds $marker',
    async ({ variant, expected, marker }) => {
      const binding = variant ? ` [variant]="'${variant}'"` : ''
      await renderTemplate([ItemMedia], `<div uiItemMedia${binding}></div>`)
      const media = slot('item-media')!
      expect(media.getAttribute('data-variant')).toBe(expected)
      expect(media.classList).toContain(marker)
    },
  )
})
