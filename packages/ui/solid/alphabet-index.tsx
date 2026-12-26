import { omit } from 'solid-js'
import { AlphabetIndex as AlphabetIndexPrimitive } from '@hamur/ui-solid/alphabet-index'
import {
  type AlphabetIndexRootProps,
  type AlphabetIndexSectionProps,
  type AlphabetIndexListProps,
  type AlphabetIndexItemProps,
  type AlphabetIndexBubbleProps,
} from '@hamur/ui-solid/alphabet-index'
import {
  alphabetIndexClassName,
  alphabetIndexSectionClassName,
  alphabetIndexListClassName,
  alphabetIndexItemClassName,
  alphabetIndexBubbleClassName,
} from '../styles/alphabet-index.ts'
import { cn } from '../styles/utils.ts'

function AlphabetIndex(props: AlphabetIndexRootProps) {
  const rest = omit(props, 'class')
  return (
    <AlphabetIndexPrimitive.Root
      data-slot="alphabet-index"
      class={cn(alphabetIndexClassName, props.class)}
      {...rest}
    />
  )
}

function AlphabetIndexSection(props: AlphabetIndexSectionProps) {
  const rest = omit(props, 'class')
  return (
    <AlphabetIndexPrimitive.Section
      data-slot="alphabet-index-section"
      class={cn(alphabetIndexSectionClassName, props.class)}
      {...rest}
    />
  )
}

function AlphabetIndexList(props: AlphabetIndexListProps) {
  const rest = omit(props, 'class')
  return (
    <AlphabetIndexPrimitive.List
      data-slot="alphabet-index-list"
      class={cn(alphabetIndexListClassName, props.class)}
      {...rest}
    />
  )
}

function AlphabetIndexItem(props: AlphabetIndexItemProps) {
  const rest = omit(props, 'class')
  return (
    <AlphabetIndexPrimitive.Item
      data-slot="alphabet-index-item"
      class={cn(alphabetIndexItemClassName, props.class)}
      {...rest}
    />
  )
}

function AlphabetIndexBubble(props: AlphabetIndexBubbleProps) {
  const rest = omit(props, 'class')
  return (
    <AlphabetIndexPrimitive.Bubble
      data-slot="alphabet-index-bubble"
      class={cn(alphabetIndexBubbleClassName, props.class)}
      {...rest}
    />
  )
}

export {
  AlphabetIndex,
  AlphabetIndexSection,
  AlphabetIndexList,
  AlphabetIndexItem,
  AlphabetIndexBubble,
}
