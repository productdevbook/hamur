'use client'

import { AlphabetIndex as AlphabetIndexPrimitive } from '@hamur/ui-react/alphabet-index'
import {
  alphabetIndexClassName,
  alphabetIndexSectionClassName,
  alphabetIndexListClassName,
  alphabetIndexItemClassName,
  alphabetIndexBubbleClassName,
} from '../styles/alphabet-index.ts'
import { cn } from '../styles/utils.ts'

function AlphabetIndex({ className, ...props }: AlphabetIndexPrimitive.Root.Props) {
  return (
    <AlphabetIndexPrimitive.Root
      data-slot="alphabet-index"
      className={
        typeof className === 'function'
          ? (state) => cn(alphabetIndexClassName, className(state))
          : cn(alphabetIndexClassName, className)
      }
      {...props}
    />
  )
}

function AlphabetIndexSection({ className, ...props }: AlphabetIndexPrimitive.Section.Props) {
  return (
    <AlphabetIndexPrimitive.Section
      data-slot="alphabet-index-section"
      className={
        typeof className === 'function'
          ? (state) => cn(alphabetIndexSectionClassName, className(state))
          : cn(alphabetIndexSectionClassName, className)
      }
      {...props}
    />
  )
}

function AlphabetIndexList({ className, ...props }: AlphabetIndexPrimitive.List.Props) {
  return (
    <AlphabetIndexPrimitive.List
      data-slot="alphabet-index-list"
      className={
        typeof className === 'function'
          ? (state) => cn(alphabetIndexListClassName, className(state))
          : cn(alphabetIndexListClassName, className)
      }
      {...props}
    />
  )
}

function AlphabetIndexItem({ className, ...props }: AlphabetIndexPrimitive.Item.Props) {
  return (
    <AlphabetIndexPrimitive.Item
      data-slot="alphabet-index-item"
      className={
        typeof className === 'function'
          ? (state) => cn(alphabetIndexItemClassName, className(state))
          : cn(alphabetIndexItemClassName, className)
      }
      {...props}
    />
  )
}

function AlphabetIndexBubble({ className, ...props }: AlphabetIndexPrimitive.Bubble.Props) {
  return (
    <AlphabetIndexPrimitive.Bubble
      data-slot="alphabet-index-bubble"
      className={
        typeof className === 'function'
          ? (state) => cn(alphabetIndexBubbleClassName, className(state))
          : cn(alphabetIndexBubbleClassName, className)
      }
      {...props}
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
