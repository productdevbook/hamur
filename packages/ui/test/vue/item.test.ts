import { h } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/item.ts'
import { separatorClassName } from '../../styles/separator.ts'
import { cn } from '../../styles/utils.ts'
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
} from '../../vue/item'
import { unmountAll } from './mount.ts'
import { itRendersParts, render, slot } from './parts.ts'

afterEach(unmountAll)

describe('Item', () => {
  itRendersParts([
    {
      name: 'Item',
      Component: Item,
      slot: 'item',
      tag: 'div',
      className: cn(styles.itemVariants()),
    },
    {
      name: 'ItemGroup',
      Component: ItemGroup,
      slot: 'item-group',
      tag: 'div',
      className: styles.itemGroupClassName,
    },
    {
      name: 'ItemSeparator',
      Component: ItemSeparator,
      slot: 'item-separator',
      tag: 'div',
      className: cn(separatorClassName, styles.itemSeparatorClassName),
    },
    {
      name: 'ItemMedia',
      Component: ItemMedia,
      slot: 'item-media',
      tag: 'div',
      className: cn(styles.itemMediaVariants()),
    },
    {
      name: 'ItemContent',
      Component: ItemContent,
      slot: 'item-content',
      tag: 'div',
      className: styles.itemContentClassName,
    },
    {
      name: 'ItemTitle',
      Component: ItemTitle,
      slot: 'item-title',
      tag: 'div',
      className: styles.itemTitleClassName,
    },
    {
      name: 'ItemDescription',
      Component: ItemDescription,
      slot: 'item-description',
      tag: 'p',
      className: styles.itemDescriptionClassName,
    },
    {
      name: 'ItemActions',
      Component: ItemActions,
      slot: 'item-actions',
      tag: 'div',
      className: styles.itemActionsClassName,
    },
    {
      name: 'ItemHeader',
      Component: ItemHeader,
      slot: 'item-header',
      tag: 'div',
      className: styles.itemHeaderClassName,
    },
    {
      name: 'ItemFooter',
      Component: ItemFooter,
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
      await render(() => h(Item, { variant, size }))
      const item = slot('item')!
      expect(item.getAttribute('data-variant')).toBe(variant)
      // ItemGroup's gap and ItemMedia's image size read data-size.
      expect(item.getAttribute('data-size')).toBe(size)
      expect(item.className).toBe(cn(styles.itemVariants({ variant, size })))
      for (const marker of markers) {
        expect(item.classList).toContain(marker)
      }
    },
  )

  it('renders the render element with the item classes and its slot', async () => {
    await render(() =>
      h(Item, { render: h('a', { href: '#profile' }), variant: 'outline' }, () =>
        h(ItemContent, null, () => 'Profile'),
      ),
    )
    const item = slot('item')!
    expect(item.tagName).toBe('A')
    expect(item.getAttribute('href')).toBe('#profile')
    expect(item.classList).toContain('border-border')
    expect(item.firstElementChild).toBe(slot('item-content'))
  })

  it('makes ItemGroup a list and ItemSeparator a horizontal Base UI separator', async () => {
    await render(() => h(ItemGroup, null, () => [h(Item), h(ItemSeparator)]))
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
      await render(() => h(ItemMedia, { variant }))
      const media = slot('item-media')!
      expect(media.getAttribute('data-variant')).toBe(expected)
      expect(media.classList).toContain(marker)
    },
  )
})
