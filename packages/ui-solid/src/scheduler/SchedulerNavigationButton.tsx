import type { SchedulerNavigationKind } from '@hamur/ui-dom/scheduler-primitive'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { withChildrenText } from '../internals/triggerText'
import { useSchedulerInstance } from './context'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import type { SchedulerRootState } from './SchedulerRoot'

const PARTS = {
  previous: ['prevButton', 'PrevButton'],
  next: ['nextButton', 'NextButton'],
  today: ['todayButton', 'TodayButton'],
} as const

/** The PrevButton, the NextButton and the TodayButton: named by their text, else by where they go. */
function SchedulerNavigationButton(
  kind: SchedulerNavigationKind,
  props: SchedulerNavigationButtonProps,
): JSX.Element {
  const [slot, part] = PARTS[kind]
  const instance = useSchedulerInstance(part)
  return usePart(instance, slot, withChildrenText(props, instance, slot) as UsePartProps, 'button')
}

/**
 * Shows the previous range of the view. Renders a `<button>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export function SchedulerPrevButton(props: SchedulerPrevButtonProps): JSX.Element {
  return SchedulerNavigationButton('previous', props)
}

/**
 * Shows the next range of the view. Renders a `<button>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export function SchedulerNextButton(props: SchedulerNextButtonProps): JSX.Element {
  return SchedulerNavigationButton('next', props)
}

/**
 * Shows the range that holds today. Renders a `<button>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export function SchedulerTodayButton(props: SchedulerTodayButtonProps): JSX.Element {
  return SchedulerNavigationButton('today', props)
}

export interface SchedulerNavigationButtonState extends SchedulerRootState {}

export interface SchedulerNavigationButtonProps
  extends
    PartProps<SchedulerNavigationButtonState>,
    Omit<
      JSX.ButtonHTMLAttributes<HTMLButtonElement>,
      'class' | 'style' | 'ref' | 'children' | 'aria-label' | 'aria-labelledby'
    > {
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  /**
   * Whether the button stays focusable when disabled.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface SchedulerPrevButtonState extends SchedulerNavigationButtonState {}

export interface SchedulerPrevButtonProps extends SchedulerNavigationButtonProps {}

export interface SchedulerNextButtonState extends SchedulerNavigationButtonState {}

export interface SchedulerNextButtonProps extends SchedulerNavigationButtonProps {}

export interface SchedulerTodayButtonState extends SchedulerNavigationButtonState {}

export interface SchedulerTodayButtonProps extends SchedulerNavigationButtonProps {}

export namespace SchedulerPrevButton {
  export type State = SchedulerPrevButtonState
  export type Props = SchedulerPrevButtonProps
}

export namespace SchedulerNextButton {
  export type State = SchedulerNextButtonState
  export type Props = SchedulerNextButtonProps
}

export namespace SchedulerTodayButton {
  export type State = SchedulerTodayButtonState
  export type Props = SchedulerTodayButtonProps
}
