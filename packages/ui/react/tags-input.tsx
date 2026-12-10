'use client'

import type * as React from 'react'
import { TagsInput as TagsInputPrimitive } from '@hamur/ui-react/tags-input'
import type { VariantProps } from 'class-variance-authority'
import {
  tagsInputClassName,
  tagsInputClearClassName,
  tagsInputInputClassName,
  tagsInputListClassName,
  tagsInputTagClassName,
  tagsInputTagContentClassName,
  tagsInputTagEditInputClassName,
  tagsInputTagRemoveClassName,
  tagsInputTagTextClassName,
} from '../styles/tags-input.ts'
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

// No shadcn item: one name per Base UI part (docs/design/log/tags-input.md, decision 51).
function TagsInput({ className, ...props }: TagsInputPrimitive.Root.Props) {
  return (
    <TagsInputPrimitive.Root
      data-slot="tags-input"
      className={cn(tagsInputClassName, className)}
      {...props}
    />
  )
}

function TagsInputList({ className, ...props }: TagsInputPrimitive.List.Props) {
  return (
    <TagsInputPrimitive.List
      data-slot="tags-input-list"
      className={cn(tagsInputListClassName, className)}
      {...props}
    />
  )
}

function TagsInputTag({ className, ...props }: TagsInputPrimitive.Tag.Props) {
  return (
    <TagsInputPrimitive.Tag
      data-slot="tags-input-tag"
      className={cn(tagsInputTagClassName, className)}
      {...props}
    />
  )
}

function TagsInputTagContent({ className, ...props }: TagsInputPrimitive.TagContent.Props) {
  return (
    <TagsInputPrimitive.TagContent
      data-slot="tags-input-tag-content"
      className={cn(tagsInputTagContentClassName, className)}
      {...props}
    />
  )
}

function TagsInputTagText({ className, ...props }: TagsInputPrimitive.TagText.Props) {
  return (
    <TagsInputPrimitive.TagText
      data-slot="tags-input-tag-text"
      className={cn(tagsInputTagTextClassName, className)}
      {...props}
    />
  )
}

function TagsInputTagRemove({
  className,
  children,
  variant = 'ghost',
  size = 'icon-xs',
  ...props
}: TagsInputPrimitive.TagRemove.Props & ButtonVariants) {
  return (
    <TagsInputPrimitive.TagRemove
      data-slot="tags-input-tag-remove"
      className={cn(buttonVariants({ variant, size }), tagsInputTagRemoveClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </SvgIcon>
      )}
    </TagsInputPrimitive.TagRemove>
  )
}

function TagsInputTagEditInput({ className, ...props }: TagsInputPrimitive.TagEditInput.Props) {
  return (
    <TagsInputPrimitive.TagEditInput
      data-slot="tags-input-tag-edit-input"
      className={cn(tagsInputTagEditInputClassName, className)}
      {...props}
    />
  )
}

function TagsInputInput({ className, ...props }: TagsInputPrimitive.Input.Props) {
  return (
    <TagsInputPrimitive.Input
      data-slot="tags-input-input"
      className={cn(tagsInputInputClassName, className)}
      {...props}
    />
  )
}

function TagsInputClear({
  className,
  children,
  variant = 'ghost',
  size = 'icon-xs',
  ...props
}: TagsInputPrimitive.Clear.Props & ButtonVariants) {
  return (
    <TagsInputPrimitive.Clear
      data-slot="tags-input-clear"
      className={cn(buttonVariants({ variant, size }), tagsInputClearClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </SvgIcon>
      )}
    </TagsInputPrimitive.Clear>
  )
}

export {
  TagsInput,
  TagsInputClear,
  TagsInputInput,
  TagsInputList,
  TagsInputTag,
  TagsInputTagContent,
  TagsInputTagEditInput,
  TagsInputTagRemove,
  TagsInputTagText,
}
