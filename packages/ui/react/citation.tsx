'use client'

import type { VariantProps } from 'class-variance-authority'
import { Citation as CitationPrimitive } from '@hamur/ui-react/citation'
import {
  citationArrowClassName,
  citationBackLinkClassName,
  citationCloseClassName,
  citationListClassName,
  citationListItemClassName,
  citationListLinkClassName,
  citationNextClassName,
  citationNoteRefClassName,
  citationPageClassName,
  citationPopupClassName,
  citationPortalClassName,
  citationPositionerClassName,
  citationPreviousClassName,
  citationStatusClassName,
  citationTitleClassName,
  citationTriggerClassName,
  citationViewportClassName,
} from '../styles/citation.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

function Citation(props: CitationPrimitive.Root.Props) {
  return <CitationPrimitive.Root {...props} />
}

function CitationTrigger({
  className,
  variant = 'secondary',
  size = 'xs',
  ...props
}: CitationPrimitive.Trigger.Props & ButtonVariants) {
  return (
    <CitationPrimitive.Trigger
      data-slot="citation-trigger"
      className={cn(buttonVariants({ variant, size }), citationTriggerClassName, className)}
      {...props}
    />
  )
}

function CitationNoteRef({ className, ...props }: CitationPrimitive.NoteRef.Props) {
  return (
    <CitationPrimitive.NoteRef
      data-slot="citation-note-ref"
      className={cn(citationNoteRefClassName, className)}
      {...props}
    />
  )
}

function CitationPortal({ className, ...props }: CitationPrimitive.Portal.Props) {
  return (
    <CitationPrimitive.Portal
      data-slot="citation-portal"
      className={cn(citationPortalClassName, className)}
      {...props}
    />
  )
}

function CitationPositioner({ className, ...props }: CitationPrimitive.Positioner.Props) {
  return (
    <CitationPrimitive.Positioner
      data-slot="citation-positioner"
      className={cn(citationPositionerClassName, className)}
      {...props}
    />
  )
}

function CitationPopup({ className, ...props }: CitationPrimitive.Popup.Props) {
  return (
    <CitationPrimitive.Popup
      data-slot="citation-popup"
      className={cn(citationPopupClassName, className)}
      {...props}
    />
  )
}

function CitationArrow({ className, ...props }: CitationPrimitive.Arrow.Props) {
  return (
    <CitationPrimitive.Arrow
      data-slot="citation-arrow"
      className={cn(citationArrowClassName, className)}
      {...props}
    />
  )
}

function CitationViewport({ className, ...props }: CitationPrimitive.Viewport.Props) {
  return (
    <CitationPrimitive.Viewport
      data-slot="citation-viewport"
      className={cn(citationViewportClassName, className)}
      {...props}
    />
  )
}

function CitationClose({
  className,
  variant = 'ghost',
  size = 'sm',
  ...props
}: CitationPrimitive.Close.Props & ButtonVariants) {
  return (
    <CitationPrimitive.Close
      data-slot="citation-close"
      className={cn(buttonVariants({ variant, size }), citationCloseClassName, className)}
      {...props}
    />
  )
}

function CitationTitle({ className, ...props }: CitationPrimitive.Title.Props) {
  return (
    <CitationPrimitive.Title
      data-slot="citation-title"
      className={cn(citationTitleClassName, className)}
      {...props}
    />
  )
}

function CitationPage({ className, ...props }: CitationPrimitive.Page.Props) {
  return (
    <CitationPrimitive.Page
      data-slot="citation-page"
      className={cn(citationPageClassName, className)}
      {...props}
    />
  )
}

function CitationPrevious({
  className,
  variant = 'outline',
  size = 'sm',
  ...props
}: CitationPrimitive.Previous.Props & ButtonVariants) {
  return (
    <CitationPrimitive.Previous
      data-slot="citation-previous"
      className={cn(buttonVariants({ variant, size }), citationPreviousClassName, className)}
      {...props}
    />
  )
}

function CitationNext({
  className,
  variant = 'outline',
  size = 'sm',
  ...props
}: CitationPrimitive.Next.Props & ButtonVariants) {
  return (
    <CitationPrimitive.Next
      data-slot="citation-next"
      className={cn(buttonVariants({ variant, size }), citationNextClassName, className)}
      {...props}
    />
  )
}

function CitationStatus({ className, ...props }: CitationPrimitive.Status.Props) {
  return (
    <CitationPrimitive.Status
      data-slot="citation-status"
      className={cn(citationStatusClassName, className)}
      {...props}
    />
  )
}

function CitationListLink({ className, ...props }: CitationPrimitive.ListLink.Props) {
  return (
    <CitationPrimitive.ListLink
      data-slot="citation-list-link"
      className={cn(citationListLinkClassName, className)}
      {...props}
    />
  )
}

function CitationList({ className, ...props }: CitationPrimitive.List.Props) {
  return (
    <CitationPrimitive.List
      data-slot="citation-list"
      className={cn(citationListClassName, className)}
      {...props}
    />
  )
}

function CitationListItem({ className, ...props }: CitationPrimitive.ListItem.Props) {
  return (
    <CitationPrimitive.ListItem
      data-slot="citation-list-item"
      className={cn(citationListItemClassName, className)}
      {...props}
    />
  )
}

function CitationBackLink({ className, ...props }: CitationPrimitive.BackLink.Props) {
  return (
    <CitationPrimitive.BackLink
      data-slot="citation-back-link"
      className={cn(citationBackLinkClassName, className)}
      {...props}
    />
  )
}

export {
  Citation,
  CitationArrow,
  CitationBackLink,
  CitationClose,
  CitationList,
  CitationListItem,
  CitationListLink,
  CitationNext,
  CitationNoteRef,
  CitationPage,
  CitationPopup,
  CitationPortal,
  CitationPositioner,
  CitationPrevious,
  CitationStatus,
  CitationTitle,
  CitationTrigger,
  CitationViewport,
}
