import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  AccordionChangeEventDetails,
  AccordionOrientation,
  AccordionRootState as CoreAccordionRootState,
} from '@hamur/ui-core'
import { accordionPrimitive, accordionTags } from '@hamur/ui-dom/accordion'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'

const parts = createParts(accordionPrimitive, accordionTags)

/**
 * Groups all parts of the accordion.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Accordion](https://base-ui.com/react/components/accordion)
 */
export function AccordionRoot<Value = any>(props: AccordionRootProps<Value>): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export type AccordionValue<Value = any> = Value[]
export type AccordionRootState<Value = any> = CoreAccordionRootState<Value>
export type AccordionRootChangeEventDetails = AccordionChangeEventDetails
export type AccordionRootChangeEventReason = AccordionChangeEventDetails['reason']

export interface AccordionRootProps<Value = any>
  extends
    PartProps<AccordionRootState<Value>>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'class' | 'style' | 'ref' | 'children' | 'defaultValue' | 'onChange'
    > {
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

export namespace AccordionRoot {
  export type Value<TValue = any> = AccordionValue<TValue>
  export type State<TValue = any> = AccordionRootState<TValue>
  export type Props<TValue = any> = AccordionRootProps<TValue>
  export type ChangeEventReason = AccordionRootChangeEventReason
  export type ChangeEventDetails = AccordionRootChangeEventDetails
}
