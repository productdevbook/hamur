import { Directive, computed, input } from '@angular/core'
import { useRender } from '@hamur/ui-angular/use-render'
import type { VariantProps } from 'class-variance-authority'
import {
  itemActionsClassName,
  itemContentClassName,
  itemDescriptionClassName,
  itemFooterClassName,
  itemGroupClassName,
  itemHeaderClassName,
  itemMediaVariants,
  itemSeparatorClassName,
  itemTitleClassName,
  itemVariants,
} from '../../styles/item.ts'
import { cn } from '../../styles/utils.ts'
import { Separator } from '../separator/separator.ts'

type ItemVariants = VariantProps<typeof itemVariants>
type ItemMediaVariants = VariantProps<typeof itemMediaVariants>
type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiItemGroup]',
  host: { role: 'list', 'data-slot': 'item-group', '[class]': 'computedClass()' },
})
class ItemGroup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(itemGroupClassName, this.userClass()))
}

/** `<div uiItemSeparator>`: the Separator item, horizontal. */
@Directive({ selector: '[uiItemSeparator]' })
class ItemSeparator extends Separator {
  protected override readonly slot = 'item-separator'
  protected override readonly partClass = itemSeparatorClassName
}

/**
 * `<div uiItem variant="outline" size="sm">`. The state of `useRender` gives `data-slot`,
 * `data-variant` and `data-size`; React's `render={<a />}` is the element the template writes:
 * `<a uiItem href="/profile">`.
 */
@Directive({ selector: '[uiItem]' })
class Item {
  readonly variant = input<ItemVariants['variant']>('default')
  readonly size = input<ItemVariants['size']>('default')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  constructor() {
    useRender({
      state: () => ({ slot: 'item', variant: this.variant(), size: this.size() }),
      props: () => ({
        className: cn(
          itemVariants({ variant: this.variant(), size: this.size(), className: this.userClass() }),
        ),
      }),
    })
  }
}

@Directive({
  selector: '[uiItemMedia]',
  host: {
    'data-slot': 'item-media',
    '[attr.data-variant]': 'variant()',
    '[class]': 'computedClass()',
  },
})
class ItemMedia {
  readonly variant = input<ItemMediaVariants['variant']>('default')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(itemMediaVariants({ variant: this.variant(), className: this.userClass() })),
  )
}

@Directive({
  selector: '[uiItemContent]',
  host: { 'data-slot': 'item-content', '[class]': 'computedClass()' },
})
class ItemContent {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(itemContentClassName, this.userClass()))
}

@Directive({
  selector: '[uiItemTitle]',
  host: { 'data-slot': 'item-title', '[class]': 'computedClass()' },
})
class ItemTitle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(itemTitleClassName, this.userClass()))
}

/** `<p uiItemDescription>`. */
@Directive({
  selector: '[uiItemDescription]',
  host: { 'data-slot': 'item-description', '[class]': 'computedClass()' },
})
class ItemDescription {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(itemDescriptionClassName, this.userClass()))
}

@Directive({
  selector: '[uiItemActions]',
  host: { 'data-slot': 'item-actions', '[class]': 'computedClass()' },
})
class ItemActions {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(itemActionsClassName, this.userClass()))
}

@Directive({
  selector: '[uiItemHeader]',
  host: { 'data-slot': 'item-header', '[class]': 'computedClass()' },
})
class ItemHeader {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(itemHeaderClassName, this.userClass()))
}

@Directive({
  selector: '[uiItemFooter]',
  host: { 'data-slot': 'item-footer', '[class]': 'computedClass()' },
})
class ItemFooter {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(itemFooterClassName, this.userClass()))
}

export {
  Item,
  ItemMedia,
  ItemContent,
  ItemActions,
  ItemGroup,
  ItemSeparator,
  ItemTitle,
  ItemDescription,
  ItemHeader,
  ItemFooter,
}
