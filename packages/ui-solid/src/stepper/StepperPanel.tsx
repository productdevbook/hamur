import { createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { StepperPanelState as CoreStepperPanelState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { useBaseUiId } from '../internals/ids'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import type { TransitionStatus } from '../internals/transition'
import { useStepperInstance } from './StepperRoot'

/**
 * The content of a step, shown while it is current: a `group` in `pattern="list"`, a `tabpanel`
 * in `pattern="tabs"`, labelled by the step's Title.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Stepper](https://base-ui.com/react/components/stepper)
 */
export function StepperPanel(props: StepperPanelProps): JSX.Element {
  const id = useBaseUiId(() => props.id)
  const own = merge(props, {
    get id() {
      return id()
    },
    partKey: createUniqueId(),
  })
  return usePart(useStepperInstance(), 'panel', own as UsePartProps, 'div')
}

export interface StepperPanelState extends CoreStepperPanelState {
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface StepperPanelProps
  extends
    PartProps<StepperPanelState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  /**
   * The value of the step this panel belongs to.
   */
  value: any
  id?: string | undefined
  /**
   * Whether to keep the element in the DOM while the step is not current, so its fields keep
   * their values and stay registered with the Form.
   * @default true
   */
  keepMounted?: boolean | undefined
  /**
   * The element to focus when a move made from inside the stepper shows this panel.
   *
   * - `true`: the panel itself.
   * - `false`: do not move focus.
   * - `RefObject`: the ref element.
   * - `function`: return an element, `true` or `null` for the panel, or `false` to do nothing.
   * @default true
   */
  initialFocus?:
    | boolean
    | { current: HTMLElement | null }
    | (() => boolean | HTMLElement | null | void)
    | undefined
}

export namespace StepperPanel {
  export type State = StepperPanelState
  export type Props = StepperPanelProps
}
