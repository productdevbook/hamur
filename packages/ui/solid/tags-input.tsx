import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { TagsInput as TagsInputPrimitive } from '@hamur/ui-solid/tags-input'
import type {
  TagsInputClearProps,
  TagsInputInputProps,
  TagsInputListProps,
  TagsInputRootProps,
  TagsInputTagContentProps,
  TagsInputTagEditInputProps,
  TagsInputTagProps,
  TagsInputTagRemoveProps,
  TagsInputTagTextProps,
} from '@hamur/ui-solid/tags-input'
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

// No shadcn item: one name per Base UI part (docs/design/log/tags-input.md, decision 51).
function TagsInput(props: TagsInputRootProps) {
  const rest = omit(props, 'class')
  return (
    <TagsInputPrimitive.Root
      data-slot="tags-input"
      class={cn(tagsInputClassName, props.class)}
      {...rest}
    />
  )
}

function TagsInputList(props: TagsInputListProps) {
  const rest = omit(props, 'class')
  return (
    <TagsInputPrimitive.List
      data-slot="tags-input-list"
      class={cn(tagsInputListClassName, props.class)}
      {...rest}
    />
  )
}

function TagsInputTag(props: TagsInputTagProps) {
  const rest = omit(props, 'class')
  return (
    <TagsInputPrimitive.Tag
      data-slot="tags-input-tag"
      class={cn(tagsInputTagClassName, props.class)}
      {...rest}
    />
  )
}

function TagsInputTagContent(props: TagsInputTagContentProps) {
  const rest = omit(props, 'class')
  return (
    <TagsInputPrimitive.TagContent
      data-slot="tags-input-tag-content"
      class={cn(tagsInputTagContentClassName, props.class)}
      {...rest}
    />
  )
}

function TagsInputTagText(props: TagsInputTagTextProps) {
  const rest = omit(props, 'class')
  return (
    <TagsInputPrimitive.TagText
      data-slot="tags-input-tag-text"
      class={cn(tagsInputTagTextClassName, props.class)}
      {...rest}
    />
  )
}

function TagsInputTagRemove(props: TagsInputTagRemoveProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <TagsInputPrimitive.TagRemove
      data-slot="tags-input-tag-remove"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-xs' }),
        tagsInputTagRemoveClassName,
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
    </TagsInputPrimitive.TagRemove>
  )
}

function TagsInputTagEditInput(props: TagsInputTagEditInputProps) {
  const rest = omit(props, 'class')
  return (
    <TagsInputPrimitive.TagEditInput
      data-slot="tags-input-tag-edit-input"
      class={cn(tagsInputTagEditInputClassName, props.class)}
      {...rest}
    />
  )
}

function TagsInputInput(props: TagsInputInputProps) {
  const rest = omit(props, 'class')
  return (
    <TagsInputPrimitive.Input
      data-slot="tags-input-input"
      class={cn(tagsInputInputClassName, props.class)}
      {...rest}
    />
  )
}

function TagsInputClear(props: TagsInputClearProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <TagsInputPrimitive.Clear
      data-slot="tags-input-clear"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-xs' }),
        tagsInputClearClassName,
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
