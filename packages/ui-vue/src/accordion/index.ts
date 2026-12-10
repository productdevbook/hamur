import {
  accordionItemPrimitive,
  accordionItemTags,
  accordionPrimitive,
  accordionTags,
  getAccordionPanelAnimationOverride,
} from '@hamur/ui-dom/accordion'
import type {
  AccordionChangeEventDetails,
  AccordionItemState,
  AccordionRootState,
  AccordionValue,
} from '@hamur/ui-core'
import { useBaseUiId } from '../internals'
import type { IdleTransitionStatus } from '../internals'
import { createBareParts, injectInstance } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { panelLifeOf } from '../collapsible/panelLife'

export { useAccordionItemContext, useAccordionRootContext } from './context'
export type { AccordionItemContextValue, AccordionRootContextValue } from './context'

export type { AccordionItemState, AccordionRootState, AccordionValue }
export type AccordionRootChangeEventDetails = AccordionChangeEventDetails
export type AccordionRootChangeEventReason = AccordionChangeEventDetails['reason']
export type AccordionItemChangeEventDetails = AccordionChangeEventDetails
export type AccordionItemChangeEventReason = AccordionChangeEventDetails['reason']
export type AccordionHeaderState = AccordionItemState
export type AccordionTriggerState = AccordionItemState
export interface AccordionPanelState extends AccordionItemState {
  transitionStatus: IdleTransitionStatus
}

/** The root binds after its items, which register their elements with it once the page has them. */
const accordionRoot: RootCapability = {
  props: {},
  late: true,
  setup: () => ({ attrs: (rest) => rest, after: () => [] }),
}

/** The item is given its root's instance, and a generated `value` when the author gives none. */
const accordionItem: RootCapability = {
  props: {},
  outside:
    'Base UI: AccordionItemContext is missing. Accordion parts must be placed within <Accordion.Item>.',
  before(props) {
    const root = injectInstance(accordionPrimitive)
    if (!root) {
      throw new Error(
        'Base UI: AccordionRootContext is missing. Accordion parts must be placed within <Accordion.Root>.',
      )
    }
    const fallback = useBaseUiId()
    return () => ({ root, value: props.value ?? fallback.value })
  },
  setup: () => ({ attrs: (rest) => rest, after: () => [] }),
}

const rootRefOf = (element: () => Element | undefined) => ({
  get current() {
    return (element() as HTMLElement | undefined) ?? null
  },
})

/** The trigger's `id` is the author's unless empty, else the generated one that labels the panel. */
const triggerLife: PartLife = (_instance, _props, attrs, element, expose) => {
  const generated = useBaseUiId()
  expose?.({ rootRef: rootRefOf(element) })
  return {
    attrs: new Proxy(attrs, {
      get: (target, key) => (key === 'id' ? target.id || generated.value : target[key as string]),
    }),
  }
}

const panelLife = panelLifeOf(
  getAccordionPanelAnimationOverride,
  (instance, props) =>
    props.hiddenUntilFound ??
    (instance.state as { root?: { options: { hiddenUntilFound?: boolean } } }).root?.options
      .hiddenUntilFound,
)
const accordionPanelLife: PartLife = (instance, props, attrs, element, expose) => {
  expose?.({ rootRef: rootRefOf(element) })
  return panelLife(instance, props, attrs, element, expose)
}

const rootParts = createBareParts(accordionPrimitive, accordionTags, accordionRoot)
const itemParts = createBareParts(accordionItemPrimitive, accordionItemTags, accordionItem, {
  trigger: triggerLife,
  panel: accordionPanelLife,
})

/** Groups all parts of the accordion. Renders a `<div>` element. */
export const AccordionRoot = rootParts.Root

/** Groups an accordion header with the corresponding panel. Renders a `<div>` element. */
export const AccordionItem = itemParts.Root

/** A heading that labels the corresponding panel. Renders an `<h3>` element. */
export const AccordionHeader = itemParts.Header

/** A button that opens and closes the corresponding panel. Renders a `<button>` element. */
export const AccordionTrigger = itemParts.Trigger

/** A collapsible panel with the accordion item contents. Renders a `<div>` element. */
export const AccordionPanel = itemParts.Panel

export const AccordionRootDataAttributes = {
  /** Present when the accordion is disabled. */
  disabled: 'data-disabled',
  /** Indicates the orientation of the accordion. */
  orientation: 'data-orientation',
} as const
export const AccordionItemDataAttributes = {
  /** The index of the accordion item. */
  index: 'data-index',
  /** Present when the accordion item is disabled. */
  disabled: 'data-disabled',
  /** Present when the accordion item is open. */
  open: 'data-open',
} as const
export const AccordionHeaderDataAttributes = AccordionItemDataAttributes
export const AccordionTriggerDataAttributes = {
  /** The index of the accordion item. */
  index: 'data-index',
  /** Present when the accordion panel is open. */
  panelOpen: 'data-panel-open',
  /** Present when the accordion item is disabled. */
  disabled: 'data-disabled',
} as const
export const AccordionPanelDataAttributes = {
  /** The index of the accordion item. */
  index: 'data-index',
  /** Present when the accordion panel is open. */
  open: 'data-open',
  /** Indicates the orientation of the accordion. */
  orientation: 'data-orientation',
  /** Present when the accordion item is disabled. */
  disabled: 'data-disabled',
  /** Present when the panel begins animating in. */
  startingStyle: 'data-starting-style',
  /** Present when the panel is animating out. */
  endingStyle: 'data-ending-style',
} as const
export const AccordionPanelCssVars = {
  /** The accordion panel's height. */
  accordionPanelHeight: '--accordion-panel-height',
  /** The accordion panel's width. */
  accordionPanelWidth: '--accordion-panel-width',
} as const

export const Accordion = {
  Root: AccordionRoot,
  Item: AccordionItem,
  Header: AccordionHeader,
  Trigger: AccordionTrigger,
  Panel: AccordionPanel,
}
