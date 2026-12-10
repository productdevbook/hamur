import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { TagGroup as TagGroupPrimitive } from '@hamur/ui-solid/tag-group'
import type {
  TagGroupEmptyProps,
  TagGroupRootProps,
  TagGroupTagContentProps,
  TagGroupTagProps,
  TagGroupTagRemoveProps,
  TagGroupTagTextProps,
} from '@hamur/ui-solid/tag-group'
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
function TagGroup<Value, Multiple extends boolean | undefined = false>(
  props: TagGroupRootProps<Value, Multiple>,
) {
  const rest = omit(props, 'class')
  return (
    <TagGroupPrimitive.Root
      data-slot="tag-group"
      class={cn(tagGroupClassName, props.class)}
      {...rest}
    />
  )
}

function TagGroupTag(props: TagGroupTagProps) {
  const rest = omit(props, 'class')
  return (
    <TagGroupPrimitive.Tag
      data-slot="tag-group-tag"
      class={cn(tagGroupTagClassName, props.class)}
      {...rest}
    />
  )
}

/** The chip, with lucide's Check before its content while the tag is selected. */
function TagGroupTagContent(props: TagGroupTagContentProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <TagGroupPrimitive.TagContent
      data-slot="tag-group-tag-content"
      class={cn(tagGroupTagContentClassName, props.class)}
      {...rest}
    >
      <SvgIcon class={tagGroupTagCheckClassName}>
        <path d="M20 6 9 17l-5-5" />
      </SvgIcon>
      {props.children}
    </TagGroupPrimitive.TagContent>
  )
}

function TagGroupTagText(props: TagGroupTagTextProps) {
  const rest = omit(props, 'class')
  return (
    <TagGroupPrimitive.TagText
      data-slot="tag-group-tag-text"
      class={cn(tagGroupTagTextClassName, props.class)}
      {...rest}
    />
  )
}

function TagGroupTagRemove(props: TagGroupTagRemoveProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <TagGroupPrimitive.TagRemove
      data-slot="tag-group-tag-remove"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-xs' }),
        tagGroupTagRemoveClassName,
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
    </TagGroupPrimitive.TagRemove>
  )
}

function TagGroupEmpty(props: TagGroupEmptyProps) {
  const rest = omit(props, 'class')
  return (
    <TagGroupPrimitive.Empty
      data-slot="tag-group-empty"
      class={cn(tagGroupEmptyClassName, props.class)}
      {...rest}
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
