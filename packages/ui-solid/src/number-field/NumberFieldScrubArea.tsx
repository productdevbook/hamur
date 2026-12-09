import { createComponent, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { numberFieldPrimitive, numberFieldTags } from '@hamur/ui-dom/number-field'
import type { NumberFieldView } from '@hamur/ui-dom/number-field'
import type { PartProps } from '../internals/Element'
import { usePart, useRootInstance, useSelect } from '../internals/primitive'
import { NumberFieldScrubAreaContext } from './context'
import type { NumberFieldRootState } from './context'

/**
 * An interactive area where the user can click and drag to change the field value.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Number Field](https://base-ui.com/react/components/number-field)
 */
export function NumberFieldScrubArea(props: NumberFieldScrubAreaProps): JSX.Element {
  const instance = useRootInstance(numberFieldPrimitive, 'NumberField')
  // Each scrub area has its own scrubbing state in its context, as upstream's did.
  let area: Element | null = null
  const bits = useSelect(
    instance,
    (state: NumberFieldView) =>
      Number(state.scrubbing && state.scrubArea !== null && state.scrubArea === area) |
      (Number(state.touchInput) << 1) |
      (Number(state.pointerLockDenied) << 2),
  )
  const context: NumberFieldScrubAreaContext = {
    get isScrubbing() {
      return Boolean(bits() & 1)
    },
    get isTouchInput() {
      return Boolean(bits() & 2)
    },
    get isPointerLockDenied() {
      return Boolean(bits() & 4)
    },
    scrubAreaCursorRef: { current: null },
  }
  return createComponent(NumberFieldScrubAreaContext, {
    value: context,
    get children() {
      return usePart(
        instance,
        'scrubArea',
        merge(props, {
          get ref() {
            return [
              props.ref,
              (element: Element) => {
                area = element
              },
            ]
          },
        }) as never,
        numberFieldTags.scrubArea,
      )
    },
  })
}

export interface NumberFieldScrubAreaState extends NumberFieldRootState {}

export interface NumberFieldScrubAreaProps
  extends
    PartProps<NumberFieldScrubAreaState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Cursor movement direction in the scrub area.
   * @default 'horizontal'
   */
  direction?: 'horizontal' | 'vertical' | undefined
  /**
   * Determines how many pixels the cursor must move to change the value by one step.
   * @default 2
   */
  pixelSensitivity?: number | undefined
  /**
   * A distance in pixels that the cursor can move before it teleports to the opposite side of
   * the scrub area (a larger value means a larger area). By default, the cursor wraps at the
   * viewport edges.
   */
  teleportDistance?: number | undefined
}

export namespace NumberFieldScrubArea {
  export type State = NumberFieldScrubAreaState
  export type Props = NumberFieldScrubAreaProps
}
