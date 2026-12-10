import type {
  AccordionChangeEventDetails,
  AccordionItemState as CoreAccordionItemState,
  AccordionOrientation,
  AccordionRootState as CoreAccordionRootState,
  CollapsibleTransitionStatus,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export type AccordionValue<Value = any> = Value[]
export type AccordionRootState<Value = any> = CoreAccordionRootState<Value>
export type AccordionRootChangeEventDetails = AccordionChangeEventDetails
export type AccordionRootChangeEventReason = AccordionChangeEventDetails['reason']

export interface AccordionRootProps<Value = any> extends PartProps<AccordionRootState<Value>> {
  /**
   * The controlled value of the item(s) that should be expanded.
   *
   * To render an uncontrolled accordion, use the `defaultValue` prop instead.
   */
  value?: AccordionValue<Value> | undefined
  /**
   * The uncontrolled value of the item(s) that should be initially expanded.
   *
   * To render a controlled accordion, use the `value` prop instead.
   */
  defaultValue?: AccordionValue<Value> | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Allows the browser's built-in page search to find and expand the panel contents.
   *
   * Overrides the `keepMounted` prop and uses `hidden="until-found"`
   * to hide the element without removing it from the DOM.
   * @default false
   */
  hiddenUntilFound?: boolean | undefined
  /**
   * Whether to keep the element in the DOM while the panel is closed.
   * This prop is ignored when `hiddenUntilFound` is used.
   * @default false
   */
  keepMounted?: boolean | undefined
  /**
   * Deprecated following the [APG guidance update](https://github.com/w3c/aria-practices/pull/3434)
   * to remove roving focus.
   *
   * This prop no longer affects keyboard focus behavior.
   * @deprecated
   */
  loopFocus?: boolean | undefined
  /**
   * Event handler called when an accordion item is expanded or collapsed.
   * Provides the new value as an argument.
   */
  onValueChange?:
    | ((value: AccordionValue<Value>, eventDetails: AccordionRootChangeEventDetails) => void)
    | undefined
  /**
   * Whether multiple items can be open at the same time.
   * @default false
   */
  multiple?: boolean | undefined
  /**
   * Deprecated following the [APG guidance update](https://github.com/w3c/aria-practices/pull/3434)
   * to remove roving focus.
   *
   * This prop no longer affects keyboard focus behavior.
   * @default 'vertical'
   * @deprecated
   */
  orientation?: AccordionOrientation | undefined
}

export type AccordionItemState = CoreAccordionItemState
export type AccordionItemChangeEventDetails = AccordionChangeEventDetails
export type AccordionItemChangeEventReason = AccordionChangeEventDetails['reason']

export interface AccordionItemProps extends PartProps<AccordionItemState> {
  /**
   * A unique value that identifies this accordion item.
   * If no value is provided, a unique ID will be generated automatically.
   * Use when controlling the accordion programmatically, or to set an initial
   * open state.
   */
  value?: any
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Event handler called when the panel is opened or closed.
   */
  onOpenChange?:
    | ((open: boolean, eventDetails: AccordionItemChangeEventDetails) => void)
    | undefined
}

export interface AccordionHeaderState extends AccordionItemState {}

export interface AccordionHeaderProps extends PartProps<AccordionHeaderState> {}

export interface AccordionTriggerState extends AccordionItemState {}

export interface AccordionTriggerProps extends PartProps<AccordionTriggerState> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface AccordionPanelState extends AccordionItemState {
  /** The transition status of the component. */
  transitionStatus: CollapsibleTransitionStatus
}

export interface AccordionPanelProps extends PartProps<AccordionPanelState> {
  /**
   * Allows the browser's built-in page search to find and expand the panel contents.
   *
   * Overrides the `keepMounted` prop and uses `hidden="until-found"`
   * to hide the element without removing it from the DOM.
   * @default false
   */
  hiddenUntilFound?: boolean | undefined
  /**
   * Whether to keep the element in the DOM while the panel is closed.
   * This prop is ignored when `hiddenUntilFound` is used.
   * @default false
   */
  keepMounted?: boolean | undefined
}
