import { computed, inject, provide } from 'vue'
import type { ComputedRef, InjectionKey } from 'vue'
import {
  citationPrimitive,
  citationTags,
  getCitationText,
  getCitationTriggerTag,
} from '@hamur/ui-dom/citation'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { useBaseUiId } from '../internals'
import { anchoredPopupParts } from '../primitive-popup-anchored'
import { useOption } from '../primitive'
import type { PartLife } from '../primitive'
import type { PopoverChangeEventDetails } from '../popover'

type Props = Record<string, any>

export type {
  CitationLabels,
  CitationNavigateDetails,
  CitationReference,
  CitationReferences,
  CitationSource,
} from '@hamur/ui-core'
export type CitationChangeEventDetails = PopoverChangeEventDetails

export interface CitationRootState {}
export interface CitationTriggerState {
  /** Whether the marker is disabled. */
  disabled: boolean
  /** Whether the popup is open and was opened by this marker. */
  open: boolean
  /** The number of sources the marker cites. */
  count: number
  /** Whether no source of the Root has the marker's ids. */
  unresolved: boolean
}
export interface CitationNoteRefState {
  /** Whether the marker was last navigated from or to. */
  active: boolean
  /** Whether no source of the Root has the marker's id. */
  unresolved: boolean
}
export interface CitationPageState {
  /** Whether the page is shown. */
  active: boolean
}
export interface CitationListItemState {
  /** Whether the entry was last navigated from or to. */
  active: boolean
  /** The number of the source. */
  number: number | undefined
  /** How many markers cite the source. */
  references: number
}
export interface CitationPagerState {
  /** Whether the pager is at its bound. */
  disabled: boolean
}

export const CitationTriggerDataAttributes = {
  popupOpen: 'data-popup-open',
  pressed: 'data-pressed',
  disabled: 'data-disabled',
  count: 'data-count',
  unresolved: 'data-unresolved',
} as const
export const CitationNoteRefDataAttributes = {
  active: 'data-active',
  unresolved: 'data-unresolved',
} as const
export const CitationPageDataAttributes = { active: 'data-active' } as const
export const CitationListItemDataAttributes = { active: 'data-active' } as const
export const CitationPagerDataAttributes = { disabled: 'data-disabled' } as const

/** `props` with the values the renderer gives read in place of the author's. */
const withProps = (props: Props, given: Record<string, () => unknown>): Props =>
  new Proxy(props, {
    get: (target, name, receiver) =>
      typeof name === 'string' && Object.hasOwn(given, name)
        ? given[name]!()
        : Reflect.get(target, name, receiver),
  })

/** The name the author gave a part, which its slot reads to leave its own out. */
const labelling = (attrs: Props) => ({
  ariaLabel: () => attrs['aria-label'],
  ariaLabelledby: () => attrs['aria-labelledby'],
})

const sourcesOf = (_: unknown, options: any) => options.sources
const referencesOf = (_: unknown, options: any) => options.references
const labelsOf = (_: unknown, options: any) => options.labels
const markersOf = (state: any) => state.markers
const pagedOf = (state: any) => state.paged
const payloadOf = (state: any) => state.payload
const activeTriggerOf = (state: any) => state.activeTrigger

/** The part's default text, unless the author gave it content. */
function text(
  instance: AnyInstance,
  part: Parameters<typeof getCitationText>[0],
  props: () => object,
  reads: ((state: any, options: any) => unknown)[],
): NonNullable<Exclude<ReturnType<PartLife>, void>['children']> {
  const refs = reads.map((read) => useOption(instance, read))
  return (slot) =>
    slot ??
    ((() => {
      for (const each of refs) void each.value
      return getCitationText(part, instance.state, instance.options, props())
    }) as never)
}

const triggerLife: PartLife = (instance, props, attrs) => {
  const sources = useOption(instance, sourcesOf)
  return {
    // A copy, as the trigger spreads its props.
    get props() {
      return {
        ...props,
        ariaLabel: attrs['aria-label'],
        ariaLabelledby: attrs['aria-labelledby'],
      }
    },
    tag: () => {
      void sources.value
      return getCitationTriggerTag(instance.options, props as never)
    },
    children: text(instance, 'trigger', () => props, [sourcesOf]),
  }
}

// Declared, so the trigger registers under the author's id.
triggerLife.props = { id: { type: String, default: undefined } }

/** The id a marker registers is the author's, which Vue passes as an attribute. */
const noteRefLife: PartLife = (instance, props, attrs) => {
  const key = useBaseUiId()
  return {
    props: withProps(props, {
      ...labelling(attrs),
      id: () => attrs.id,
      partKey: () => (attrs.id as string | undefined) ?? key.value,
    }),
    children: text(instance, 'noteRef', () => props, [sourcesOf]),
  }
}

const titleLife: PartLife = (instance) => ({
  children: text(instance, 'title', () => ({}), [
    sourcesOf,
    labelsOf,
    pagedOf,
    payloadOf,
    activeTriggerOf,
  ]),
})

const listLinkLife: PartLife = (instance) => ({
  children: text(instance, 'listLink', () => ({}), [labelsOf]),
})

const keyedLife: PartLife = (_instance, props) => {
  const key = useBaseUiId()
  return { props: withProps(props, { partKey: () => key.value }) }
}

const pagerLife: PartLife = (_instance, props, attrs) => ({
  props: withProps(props, labelling(attrs)),
})

const SourceKey: InjectionKey<ComputedRef<string>> = Symbol('CitationSource')

const listItemLife: PartLife = (instance, props, attrs, element, expose) => {
  provide(
    SourceKey,
    computed(() => props.source as string),
  )
  return keyedLife(instance, props, attrs, element, expose)
}

const backLinkLife: PartLife = (instance, props, attrs) => {
  const source = inject(SourceKey, undefined)
  if (!source) {
    throw new Error('Base UI: <Citation.BackLink> must be placed within <Citation.ListItem>.')
  }
  const key = useBaseUiId()
  const own = withProps(props, {
    ...labelling(attrs),
    source: () => source.value,
    partKey: () => key.value,
  })
  return {
    props: own,
    children: text(instance, 'backLink', () => own, [sourcesOf, referencesOf, markersOf]),
  }
}

const parts = anchoredPopupParts(
  citationPrimitive,
  citationTags,
  'Citation',
  {},
  {
    root: () => ({ baseId: useBaseUiId().value }),
    lives: {
      trigger: triggerLife,
      noteRef: noteRefLife,
      title: titleLife,
      page: keyedLife,
      previous: pagerLife,
      next: pagerLife,
      listLink: listLinkLife,
      listItem: listItemLife,
      backLink: backLinkLife,
    },
  },
)

/**
 * Numbers the sources and groups the markers, the popup and the source list.
 * Doesn't render its own HTML element.
 */
export const CitationRoot = parts.Root
/**
 * A marker in the text that opens the popup with its sources.
 * Renders a `<button>` element, or a `<span>` while none of its sources is known.
 */
export const CitationTrigger = parts.Trigger
/**
 * A footnote marker: a link to the entry of its source in the list.
 * Renders an `<a>` element.
 */
export const CitationNoteRef = parts.NoteRef
export const CitationPortal = parts.Portal
export const CitationPositioner = parts.Positioner
export const CitationPopup = parts.Popup
export const CitationArrow = parts.Arrow
export const CitationViewport = parts.Viewport
export const CitationClose = parts.Close
export const CitationTitle = parts.Title
export const CitationPage = parts.Page
export const CitationPrevious = parts.Previous
export const CitationNext = parts.Next
export const CitationStatus = parts.Status
export const CitationListLink = parts.ListLink
export const CitationList = parts.List
export const CitationListItem = parts.ListItem
export const CitationBackLink = parts.BackLink

export const Citation: {
  Root: typeof CitationRoot
  Trigger: typeof CitationTrigger
  NoteRef: typeof CitationNoteRef
  Portal: typeof CitationPortal
  Positioner: typeof CitationPositioner
  Popup: typeof CitationPopup
  Arrow: typeof CitationArrow
  Viewport: typeof CitationViewport
  Close: typeof CitationClose
  Title: typeof CitationTitle
  Page: typeof CitationPage
  Previous: typeof CitationPrevious
  Next: typeof CitationNext
  Status: typeof CitationStatus
  ListLink: typeof CitationListLink
  List: typeof CitationList
  ListItem: typeof CitationListItem
  BackLink: typeof CitationBackLink
} = {
  Root: CitationRoot,
  Trigger: CitationTrigger,
  NoteRef: CitationNoteRef,
  Portal: CitationPortal,
  Positioner: CitationPositioner,
  Popup: CitationPopup,
  Arrow: CitationArrow,
  Viewport: CitationViewport,
  Close: CitationClose,
  Title: CitationTitle,
  Page: CitationPage,
  Previous: CitationPrevious,
  Next: CitationNext,
  Status: CitationStatus,
  ListLink: CitationListLink,
  List: CitationList,
  ListItem: CitationListItem,
  BackLink: CitationBackLink,
}
