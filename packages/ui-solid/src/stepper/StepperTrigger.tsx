import { createMemo, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { StepperItemState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { useSelect } from '../internals/primitive'
import { useItemPart, useStepperItem } from './context'
import { useStepperInstance } from './StepperRoot'

const selectLink = (_: unknown, options: { pattern: string; getStepHref?: unknown }) =>
  options.pattern === 'list' && options.getStepHref !== undefined

/**
 * Activates its step and is named by the step's Title: a button, a tab in `pattern="tabs"`, or a
 * link when the Root has `getStepHref`.
 * Renders a `<button>` element, or an `<a>` element with `getStepHref`.
 *
 * Documentation: [Base UI Stepper](https://base-ui.com/react/components/stepper)
 */
export function StepperTrigger(props: StepperTriggerProps): JSX.Element {
  const instance = useStepperInstance()
  const inItem = Boolean(useStepperItem(true))
  const link = useSelect(instance, selectLink)
  const settings = { id: inItem, optional: true } as const
  // A Root that gains or loses `getStepHref` switches the Trigger between a button and a link.
  const element = createMemo(() =>
    untrack(() =>
      inItem && link()
        ? useItemPart('link', props, 'a', settings, instance)
        : useItemPart('trigger', props, 'button', { ...settings, key: true }, instance),
    ),
  )
  return element as unknown as JSX.Element
}

export interface StepperTriggerState extends StepperItemState {}

export interface StepperTriggerProps
  extends
    PartProps<StepperTriggerState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
  /**
   * Whether the Trigger stays focusable while its step is disabled or cannot be reached, with
   * `aria-disabled`. When `false`, a disabled button gets the native `disabled` attribute.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}

export namespace StepperTrigger {
  export type State = StepperTriggerState
  export type Props = StepperTriggerProps
}
