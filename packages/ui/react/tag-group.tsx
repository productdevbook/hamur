'use client'

import type * as React from 'react'
import { TagGroup as TagGroupPrimitive } from '@hamur/ui-react/tag-group'
import type { VariantProps } from 'class-variance-authority'
import {
  tagGroupClassName,
  tagGroupEmptyClassName,
  tagGroupTagCheckClassName,
  tagGroupTagClassName,
  tagGroupTagContentClassName,
  tagGroupTagRemoveClassName,
  tagGroupTagTextClassName,
} from '../styles/tag-group.ts'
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
function TagGroup<Value, Multiple extends boolean | undefined = false>({
  className,
  ...props
}: TagGroupPrimitive.Root.Props<Value, Multiple>) {
  return (
    <TagGroupPrimitive.Root
      data-slot="tag-group"
      className={cn(tagGroupClassName, className)}
      {...props}
    />
  )
}

function TagGroupTag({ className, ...props }: TagGroupPrimitive.Tag.Props) {
  return (
    <TagGroupPrimitive.Tag
      data-slot="tag-group-tag"
      className={cn(tagGroupTagClassName, className)}
      {...props}
    />
  )
}

/** The chip, with lucide's Check before its content while the tag is selected. */
function TagGroupTagContent({ className, children, ...props }: TagGroupPrimitive.TagContent.Props) {
  return (
    <TagGroupPrimitive.TagContent
      data-slot="tag-group-tag-content"
      className={cn(tagGroupTagContentClassName, className)}
      {...props}
    >
      <SvgIcon className={tagGroupTagCheckClassName}>
        <path d="M20 6 9 17l-5-5" />
      </SvgIcon>
      {children}
    </TagGroupPrimitive.TagContent>
  )
}

function TagGroupTagText({ className, ...props }: TagGroupPrimitive.TagText.Props) {
  return (
    <TagGroupPrimitive.TagText
      data-slot="tag-group-tag-text"
      className={cn(tagGroupTagTextClassName, className)}
      {...props}
    />
  )
}

function TagGroupTagRemove({
  className,
  children,
  variant = 'ghost',
  size = 'icon-xs',
  ...props
}: TagGroupPrimitive.TagRemove.Props & ButtonVariants) {
  return (
    <TagGroupPrimitive.TagRemove
      data-slot="tag-group-tag-remove"
      className={cn(buttonVariants({ variant, size }), tagGroupTagRemoveClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </SvgIcon>
      )}
    </TagGroupPrimitive.TagRemove>
  )
}

function TagGroupEmpty({ className, ...props }: TagGroupPrimitive.Empty.Props) {
  return (
    <TagGroupPrimitive.Empty
      data-slot="tag-group-empty"
      className={cn(tagGroupEmptyClassName, className)}
      {...props}
    />
  )
}

export {
  TagGroup,
  TagGroupEmpty,
  TagGroupTag,
  TagGroupTagContent,
  TagGroupTagRemove,
  TagGroupTagText,
}
