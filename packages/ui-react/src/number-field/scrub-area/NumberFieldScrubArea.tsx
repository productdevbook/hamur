'use client'
import * as React from 'react'
import { numberFieldPrimitive, numberFieldTags } from '@hamur/ui-dom/number-field'
import type { NumberFieldView } from '@hamur/ui-dom/number-field'
import { instanceContext, usePart, useRootInstance, useSelect } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import type { NumberFieldRootState } from '../root/NumberFieldRoot'
import { NumberFieldScrubAreaContext } from './NumberFieldScrubAreaContext'

/** A scrub area's element, its flags as one number, and its context value for each. */
function createArea() {
  const area = {
    element: null as Element | null,
    attach: (element: Element | null) => {
      area.element = element
    },
    select: (state: NumberFieldView) =>
      Number(state.scrubbing && state.scrubArea !== null && state.scrubArea === area.element) |
      (Number(state.touchInput) << 1) |
      (Number(state.pointerLockDenied) << 2),
    contexts: [] as NumberFieldScrubAreaContext[],
    scrubAreaCursorRef: { current: null as HTMLSpanElement | null },
  }
  return area
}

const contextOf = (area: ReturnType<typeof createArea>, bits: number) =>
  (area.contexts[bits] ??= {
    isScrubbing: Boolean(bits & 1),
    isTouchInput: Boolean(bits & 2),
    isPointerLockDenied: Boolean(bits & 4),
    scrubAreaCursorRef: area.scrubAreaCursorRef,
  })

/**
 * An interactive area where the user can click and drag to change the field value.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Number Field](https://base-ui.com/react/components/number-field)
 */
export function NumberFieldScrubArea(componentProps: NumberFieldScrubArea.Props) {
  const instance = useRootInstance(instanceContext(numberFieldPrimitive), 'NumberField')
  // A sixth hook: each scrub area has its own scrubbing state in its context, as upstream's did.
  const areaRef = React.useRef<ReturnType<typeof createArea>>(null)
  const area = (areaRef.current ??= createArea())
  const bits = useSelect(instance, area.select)
  const element = usePart(
    instance,
    'scrubArea',
    { ...componentProps, ref: [componentProps.ref, area.attach] },
    numberFieldTags.scrubArea,
  )
  return (
    <NumberFieldScrubAreaContext.Provider value={contextOf(area, bits)}>
      {element}
    </NumberFieldScrubAreaContext.Provider>
  )
}

export interface NumberFieldScrubAreaState extends NumberFieldRootState {}

export interface NumberFieldScrubAreaProps extends BaseUIComponentProps<
  'span',
  NumberFieldScrubAreaState
> {
  /**
   * Cursor movement direction in the scrub area.
   * @default 'horizontal'
   */
  direction?: 'horizontal' | 'vertical' | undefined
  /**
   * Determines how many pixels the cursor must move before the value changes.
   * A higher value will make scrubbing less sensitive.
   * @default 2
   */
  pixelSensitivity?: number | undefined
  /**
   * If specified, determines the distance that the cursor may move from the center
   * of the scrub area before it will loop back around.
   */
  teleportDistance?: number | undefined
}

export namespace NumberFieldScrubArea {
  export type State = NumberFieldScrubAreaState
  export type Props = NumberFieldScrubAreaProps
}
