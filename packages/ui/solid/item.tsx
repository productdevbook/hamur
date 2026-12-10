import { merge, omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { useRender } from '@hamur/ui-solid/use-render'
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
} from '../styles/item.ts'
import { cn } from '../styles/utils.ts'
import { Separator } from './separator.tsx'

function ItemGroup(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return (
    <div role="list" data-slot="item-group" class={cn(itemGroupClassName, props.class)} {...rest} />
  )
}

function ItemSeparator(props: ComponentProps<typeof Separator>) {
  const rest = omit(props, 'class')
  return (
    <Separator
      data-slot="item-separator"
      orientation="horizontal"
      class={cn(itemSeparatorClassName, props.class)}
      {...rest}
    />
  )
}

type ItemState = {
  slot: string
  variant: VariantProps<typeof itemVariants>['variant']
  size: VariantProps<typeof itemVariants>['size']
}

function Item(
  props: Omit<ComponentProps<'div'>, 'ref'> &
    Pick<useRender.Parameters<ItemState, HTMLDivElement, undefined>, 'ref' | 'render'> &
    VariantProps<typeof itemVariants>,
) {
  const rest = omit(props, 'class', 'variant', 'size', 'render', 'ref')
  return useRender({
    defaultTagName: 'div',
    props: merge(rest, {
      get class() {
        return cn(
          itemVariants({
            variant: props.variant ?? 'default',
            size: props.size ?? 'default',
            class: props.class,
          }),
        )
      },
    }),
    get render() {
      return props.render
    },
    get ref() {
      return props.ref
    },
    state: {
      slot: 'item',
      get variant() {
        return props.variant ?? 'default'
      },
      get size() {
        return props.size ?? 'default'
      },
    },
  })
}

function ItemMedia(props: ComponentProps<'div'> & VariantProps<typeof itemMediaVariants>) {
  const rest = omit(props, 'class', 'variant')
  return (
    <div
      data-slot="item-media"
      data-variant={props.variant ?? 'default'}
      class={cn(itemMediaVariants({ variant: props.variant ?? 'default', class: props.class }))}
      {...rest}
    />
  )
}

function ItemContent(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return <div data-slot="item-content" class={cn(itemContentClassName, props.class)} {...rest} />
}

function ItemTitle(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return <div data-slot="item-title" class={cn(itemTitleClassName, props.class)} {...rest} />
}

function ItemDescription(props: ComponentProps<'p'>) {
  const rest = omit(props, 'class')
  return (
    <p data-slot="item-description" class={cn(itemDescriptionClassName, props.class)} {...rest} />
  )
}

function ItemActions(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return <div data-slot="item-actions" class={cn(itemActionsClassName, props.class)} {...rest} />
}

function ItemHeader(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return <div data-slot="item-header" class={cn(itemHeaderClassName, props.class)} {...rest} />
}

function ItemFooter(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return <div data-slot="item-footer" class={cn(itemFooterClassName, props.class)} {...rest} />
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
