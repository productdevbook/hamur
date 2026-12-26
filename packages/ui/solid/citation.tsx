import { omit } from 'solid-js'
import type { VariantProps } from 'class-variance-authority'
import { Citation as CitationPrimitive } from '@hamur/ui-solid/citation'
import type {
  CitationArrowProps,
  CitationBackLinkProps,
  CitationCloseProps,
  CitationListItemProps,
  CitationListLinkProps,
  CitationListProps,
  CitationNoteRefProps,
  CitationPageProps,
  CitationPopupProps,
  CitationPortalProps,
  CitationPositionerProps,
  CitationPagerProps,
  CitationRootProps,
  CitationStatusProps,
  CitationTitleProps,
  CitationTriggerProps,
  CitationViewportProps,
} from '@hamur/ui-solid/citation'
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

function Citation(props: CitationRootProps) {
  return <CitationPrimitive.Root {...props} />
}

function CitationTrigger(props: CitationTriggerProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <CitationPrimitive.Trigger
      data-slot="citation-trigger"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'secondary', size: props.size ?? 'xs' }),
        citationTriggerClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function CitationNoteRef(props: CitationNoteRefProps) {
  const rest = omit(props, 'class')
  return (
    <CitationPrimitive.NoteRef
      data-slot="citation-note-ref"
      class={cn(citationNoteRefClassName, props.class)}
      {...rest}
    />
  )
}

function CitationPortal(props: CitationPortalProps) {
  const rest = omit(props, 'class')
  return (
    <CitationPrimitive.Portal
      data-slot="citation-portal"
      class={cn(citationPortalClassName, props.class)}
      {...rest}
    />
  )
}

function CitationPositioner(props: CitationPositionerProps) {
  const rest = omit(props, 'class')
  return (
    <CitationPrimitive.Positioner
      data-slot="citation-positioner"
      class={cn(citationPositionerClassName, props.class)}
      {...rest}
    />
  )
}

function CitationPopup(props: CitationPopupProps) {
  const rest = omit(props, 'class')
  return (
    <CitationPrimitive.Popup
      data-slot="citation-popup"
      class={cn(citationPopupClassName, props.class)}
      {...rest}
    />
  )
}

function CitationArrow(props: CitationArrowProps) {
  const rest = omit(props, 'class')
  return (
    <CitationPrimitive.Arrow
      data-slot="citation-arrow"
      class={cn(citationArrowClassName, props.class)}
      {...rest}
    />
  )
}

function CitationViewport(props: CitationViewportProps) {
  const rest = omit(props, 'class')
  return (
    <CitationPrimitive.Viewport
      data-slot="citation-viewport"
      class={cn(citationViewportClassName, props.class)}
      {...rest}
    />
  )
}

function CitationClose(props: CitationCloseProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <CitationPrimitive.Close
      data-slot="citation-close"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'sm' }),
        citationCloseClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function CitationTitle(props: CitationTitleProps) {
  const rest = omit(props, 'class')
  return (
    <CitationPrimitive.Title
      data-slot="citation-title"
      class={cn(citationTitleClassName, props.class)}
      {...rest}
    />
  )
}

function CitationPage(props: CitationPageProps) {
  const rest = omit(props, 'class')
  return (
    <CitationPrimitive.Page
      data-slot="citation-page"
      class={cn(citationPageClassName, props.class)}
      {...rest}
    />
  )
}

function CitationPrevious(props: CitationPagerProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <CitationPrimitive.Previous
      data-slot="citation-previous"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'outline', size: props.size ?? 'sm' }),
        citationPreviousClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function CitationNext(props: CitationPagerProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <CitationPrimitive.Next
      data-slot="citation-next"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'outline', size: props.size ?? 'sm' }),
        citationNextClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function CitationStatus(props: CitationStatusProps) {
  const rest = omit(props, 'class')
  return (
    <CitationPrimitive.Status
      data-slot="citation-status"
      class={cn(citationStatusClassName, props.class)}
      {...rest}
    />
  )
}

function CitationListLink(props: CitationListLinkProps) {
  const rest = omit(props, 'class')
  return (
    <CitationPrimitive.ListLink
      data-slot="citation-list-link"
      class={cn(citationListLinkClassName, props.class)}
      {...rest}
    />
  )
}

function CitationList(props: CitationListProps) {
  const rest = omit(props, 'class')
  return (
    <CitationPrimitive.List
      data-slot="citation-list"
      class={cn(citationListClassName, props.class)}
      {...rest}
    />
  )
}

function CitationListItem(props: CitationListItemProps) {
  const rest = omit(props, 'class')
  return (
    <CitationPrimitive.ListItem
      data-slot="citation-list-item"
      class={cn(citationListItemClassName, props.class)}
      {...rest}
    />
  )
}

function CitationBackLink(props: CitationBackLinkProps) {
  const rest = omit(props, 'class')
  return (
    <CitationPrimitive.BackLink
      data-slot="citation-back-link"
      class={cn(citationBackLinkClassName, props.class)}
      {...rest}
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
