import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { EmojiPicker as EmojiPickerPrimitive } from '@hamur/ui-solid/emoji-picker'
import type { VariantProps } from 'class-variance-authority'
import {
  emojiPickerActiveEmojiClassName,
  emojiPickerCategoriesClassName,
  emojiPickerCategoryClassName,
  emojiPickerClassName,
  emojiPickerEmptyClassName,
  emojiPickerErrorClassName,
  emojiPickerGroupLabelClassName,
  emojiPickerItemClassName,
  emojiPickerListClassName,
  emojiPickerLoadingClassName,
  emojiPickerRowClassName,
  emojiPickerSearchClassName,
  emojiPickerSearchClearClassName,
  emojiPickerSkinToneClassName,
  emojiPickerSkinToneItemClassName,
  emojiPickerViewportClassName,
} from '../styles/emoji-picker.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

// lucide's icons, inline and hidden from assistive technology (10 · As built, BN-309).
function SvgIcon(props: ComponentProps<'svg'>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      {...props}
    />
  )
}

// No shadcn item: one name per Base UI part. The app writes the parts as the headless anatomy has them.
function EmojiPicker(props: ComponentProps<typeof EmojiPickerPrimitive.Root>) {
  const rest = omit(props, 'class')
  return (
    <EmojiPickerPrimitive.Root
      data-slot="emoji-picker"
      class={cn(emojiPickerClassName, props.class)}
      {...rest}
    />
  )
}

function EmojiPickerSearch(props: ComponentProps<typeof EmojiPickerPrimitive.Search>) {
  const rest = omit(props, 'class')
  return (
    <EmojiPickerPrimitive.Search
      data-slot="emoji-picker-search"
      class={cn(emojiPickerSearchClassName, props.class)}
      {...rest}
    />
  )
}

/** A ghost icon button with lucide's X unless it has content. */
function EmojiPickerSearchClear(
  props: ComponentProps<typeof EmojiPickerPrimitive.SearchClear> & ButtonVariants,
) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <EmojiPickerPrimitive.SearchClear
      data-slot="emoji-picker-search-clear"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-xs' }),
        emojiPickerSearchClearClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </SvgIcon>
      )}
    </EmojiPickerPrimitive.SearchClear>
  )
}

function EmojiPickerCategories(props: ComponentProps<typeof EmojiPickerPrimitive.Categories>) {
  const rest = omit(props, 'class')
  return (
    <EmojiPickerPrimitive.Categories
      data-slot="emoji-picker-categories"
      class={cn(emojiPickerCategoriesClassName, props.class)}
      {...rest}
    />
  )
}

function EmojiPickerCategory(props: ComponentProps<typeof EmojiPickerPrimitive.Category>) {
  const rest = omit(props, 'class')
  return (
    <EmojiPickerPrimitive.Category
      data-slot="emoji-picker-category"
      class={cn(emojiPickerCategoryClassName, props.class)}
      {...rest}
    />
  )
}

function EmojiPickerViewport(props: ComponentProps<typeof EmojiPickerPrimitive.Viewport>) {
  const rest = omit(props, 'class')
  return (
    <EmojiPickerPrimitive.Viewport
      data-slot="emoji-picker-viewport"
      class={cn(emojiPickerViewportClassName, props.class)}
      {...rest}
    />
  )
}

function EmojiPickerLoading(props: ComponentProps<typeof EmojiPickerPrimitive.Loading>) {
  const rest = omit(props, 'class')
  return (
    <EmojiPickerPrimitive.Loading
      data-slot="emoji-picker-loading"
      class={cn(emojiPickerLoadingClassName, props.class)}
      {...rest}
    />
  )
}

function EmojiPickerError(props: ComponentProps<typeof EmojiPickerPrimitive.Error>) {
  const rest = omit(props, 'class')
  return (
    <EmojiPickerPrimitive.Error
      data-slot="emoji-picker-error"
      class={cn(emojiPickerErrorClassName, props.class)}
      {...rest}
    />
  )
}

function EmojiPickerEmpty(props: ComponentProps<typeof EmojiPickerPrimitive.Empty>) {
  const rest = omit(props, 'class')
  return (
    <EmojiPickerPrimitive.Empty
      data-slot="emoji-picker-empty"
      class={cn(emojiPickerEmptyClassName, props.class)}
      {...rest}
    />
  )
}

function EmojiPickerList(props: ComponentProps<typeof EmojiPickerPrimitive.List>) {
  const rest = omit(props, 'class')
  return (
    <EmojiPickerPrimitive.List
      data-slot="emoji-picker-list"
      class={cn(emojiPickerListClassName, props.class)}
      {...rest}
    />
  )
}

function EmojiPickerGroup(props: ComponentProps<typeof EmojiPickerPrimitive.Group>) {
  const rest = omit(props, 'class')
  return (
    <EmojiPickerPrimitive.Group data-slot="emoji-picker-group" class={cn(props.class)} {...rest} />
  )
}

function EmojiPickerGroupLabel(props: ComponentProps<typeof EmojiPickerPrimitive.GroupLabel>) {
  const rest = omit(props, 'class')
  return (
    <EmojiPickerPrimitive.GroupLabel
      data-slot="emoji-picker-group-label"
      class={cn(emojiPickerGroupLabelClassName, props.class)}
      {...rest}
    />
  )
}

function EmojiPickerRow(props: ComponentProps<typeof EmojiPickerPrimitive.Row>) {
  const rest = omit(props, 'class')
  return (
    <EmojiPickerPrimitive.Row
      data-slot="emoji-picker-row"
      class={cn(emojiPickerRowClassName, props.class)}
      {...rest}
    />
  )
}

function EmojiPickerItem(props: ComponentProps<typeof EmojiPickerPrimitive.Item>) {
  const rest = omit(props, 'class')
  return (
    <EmojiPickerPrimitive.Item
      data-slot="emoji-picker-item"
      class={cn(emojiPickerItemClassName, props.class)}
      {...rest}
    />
  )
}

function EmojiPickerActiveEmoji(props: ComponentProps<typeof EmojiPickerPrimitive.ActiveEmoji>) {
  const rest = omit(props, 'class')
  return (
    <EmojiPickerPrimitive.ActiveEmoji
      data-slot="emoji-picker-active-emoji"
      class={cn(emojiPickerActiveEmojiClassName, props.class)}
      {...rest}
    />
  )
}

function EmojiPickerSkinTone(props: ComponentProps<typeof EmojiPickerPrimitive.SkinTone>) {
  const rest = omit(props, 'class')
  return (
    <EmojiPickerPrimitive.SkinTone
      data-slot="emoji-picker-skin-tone"
      class={cn(emojiPickerSkinToneClassName, props.class)}
      {...rest}
    />
  )
}

function EmojiPickerSkinToneItem(props: ComponentProps<typeof EmojiPickerPrimitive.SkinToneItem>) {
  const rest = omit(props, 'class')
  return (
    <EmojiPickerPrimitive.SkinToneItem
      data-slot="emoji-picker-skin-tone-item"
      class={cn(emojiPickerSkinToneItemClassName, props.class)}
      {...rest}
    />
  )
}

export {
  EmojiPicker,
  EmojiPickerActiveEmoji,
  EmojiPickerCategories,
  EmojiPickerCategory,
  EmojiPickerEmpty,
  EmojiPickerError,
  EmojiPickerGroup,
  EmojiPickerGroupLabel,
  EmojiPickerItem,
  EmojiPickerList,
  EmojiPickerLoading,
  EmojiPickerRow,
  EmojiPickerSearch,
  EmojiPickerSearchClear,
  EmojiPickerSkinTone,
  EmojiPickerSkinToneItem,
  EmojiPickerViewport,
}
