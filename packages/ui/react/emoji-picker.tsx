'use client'

import type * as React from 'react'
import { EmojiPicker as EmojiPickerPrimitive } from '@hamur/ui-react/emoji-picker'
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
function SvgIcon({ children, ...props }: React.ComponentProps<'svg'>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  )
}

// No shadcn item: one name per Base UI part. The app writes the parts as the headless anatomy has them.
function EmojiPicker({ className, ...props }: EmojiPickerPrimitive.Root.Props) {
  return (
    <EmojiPickerPrimitive.Root
      data-slot="emoji-picker"
      className={cn(emojiPickerClassName, className)}
      {...props}
    />
  )
}

function EmojiPickerSearch({ className, ...props }: EmojiPickerPrimitive.Search.Props) {
  return (
    <EmojiPickerPrimitive.Search
      data-slot="emoji-picker-search"
      className={cn(emojiPickerSearchClassName, className)}
      {...props}
    />
  )
}

/** A ghost icon button with lucide's X unless it has content. */
function EmojiPickerSearchClear({
  className,
  children,
  variant = 'ghost',
  size = 'icon-xs',
  ...props
}: EmojiPickerPrimitive.SearchClear.Props & ButtonVariants) {
  return (
    <EmojiPickerPrimitive.SearchClear
      data-slot="emoji-picker-search-clear"
      className={cn(buttonVariants({ variant, size }), emojiPickerSearchClearClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </SvgIcon>
      )}
    </EmojiPickerPrimitive.SearchClear>
  )
}

function EmojiPickerCategories({ className, ...props }: EmojiPickerPrimitive.Categories.Props) {
  return (
    <EmojiPickerPrimitive.Categories
      data-slot="emoji-picker-categories"
      className={cn(emojiPickerCategoriesClassName, className)}
      {...props}
    />
  )
}

function EmojiPickerCategory({ className, ...props }: EmojiPickerPrimitive.Category.Props) {
  return (
    <EmojiPickerPrimitive.Category
      data-slot="emoji-picker-category"
      className={cn(emojiPickerCategoryClassName, className)}
      {...props}
    />
  )
}

function EmojiPickerViewport({ className, ...props }: EmojiPickerPrimitive.Viewport.Props) {
  return (
    <EmojiPickerPrimitive.Viewport
      data-slot="emoji-picker-viewport"
      className={cn(emojiPickerViewportClassName, className)}
      {...props}
    />
  )
}

function EmojiPickerLoading({ className, ...props }: EmojiPickerPrimitive.Loading.Props) {
  return (
    <EmojiPickerPrimitive.Loading
      data-slot="emoji-picker-loading"
      className={cn(emojiPickerLoadingClassName, className)}
      {...props}
    />
  )
}

function EmojiPickerError({ className, ...props }: EmojiPickerPrimitive.Error.Props) {
  return (
    <EmojiPickerPrimitive.Error
      data-slot="emoji-picker-error"
      className={cn(emojiPickerErrorClassName, className)}
      {...props}
    />
  )
}

function EmojiPickerEmpty({ className, ...props }: EmojiPickerPrimitive.Empty.Props) {
  return (
    <EmojiPickerPrimitive.Empty
      data-slot="emoji-picker-empty"
      className={cn(emojiPickerEmptyClassName, className)}
      {...props}
    />
  )
}

function EmojiPickerList({ className, ...props }: EmojiPickerPrimitive.List.Props) {
  return (
    <EmojiPickerPrimitive.List
      data-slot="emoji-picker-list"
      className={cn(emojiPickerListClassName, className)}
      {...props}
    />
  )
}

function EmojiPickerGroup({ className, ...props }: EmojiPickerPrimitive.Group.Props) {
  return (
    <EmojiPickerPrimitive.Group
      data-slot="emoji-picker-group"
      className={cn(className)}
      {...props}
    />
  )
}

function EmojiPickerGroupLabel({ className, ...props }: EmojiPickerPrimitive.GroupLabel.Props) {
  return (
    <EmojiPickerPrimitive.GroupLabel
      data-slot="emoji-picker-group-label"
      className={cn(emojiPickerGroupLabelClassName, className)}
      {...props}
    />
  )
}

function EmojiPickerRow({ className, ...props }: EmojiPickerPrimitive.Row.Props) {
  return (
    <EmojiPickerPrimitive.Row
      data-slot="emoji-picker-row"
      className={cn(emojiPickerRowClassName, className)}
      {...props}
    />
  )
}

function EmojiPickerItem({ className, ...props }: EmojiPickerPrimitive.Item.Props) {
  return (
    <EmojiPickerPrimitive.Item
      data-slot="emoji-picker-item"
      className={cn(emojiPickerItemClassName, className)}
      {...props}
    />
  )
}

function EmojiPickerActiveEmoji({ className, ...props }: EmojiPickerPrimitive.ActiveEmoji.Props) {
  return (
    <EmojiPickerPrimitive.ActiveEmoji
      data-slot="emoji-picker-active-emoji"
      className={cn(emojiPickerActiveEmojiClassName, className)}
      {...props}
    />
  )
}

function EmojiPickerSkinTone({ className, ...props }: EmojiPickerPrimitive.SkinTone.Props) {
  return (
    <EmojiPickerPrimitive.SkinTone
      data-slot="emoji-picker-skin-tone"
      className={cn(emojiPickerSkinToneClassName, className)}
      {...props}
    />
  )
}

function EmojiPickerSkinToneItem({ className, ...props }: EmojiPickerPrimitive.SkinToneItem.Props) {
  return (
    <EmojiPickerPrimitive.SkinToneItem
      data-slot="emoji-picker-skin-tone-item"
      className={cn(emojiPickerSkinToneItemClassName, className)}
      {...props}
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
