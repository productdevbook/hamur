'use client'
import type { ColorChannel, WorkingColor } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useBaseUiId } from '../../internals/useBaseUiId'

/** A thumb's visually hidden range input, nested in the thumb, labelled by the picker and itself. */
export function ScopeInput(props: {
  instance: AnyInstance
  slot: string
  getAriaValueText?: ((channel: ColorChannel, color: WorkingColor) => string) | undefined
}) {
  const id = useBaseUiId()
  const partProps: UsePartProps = { id, inputId: id, suppressHydrationWarning: true }
  if (props.getAriaValueText) partProps.getAriaValueText = props.getAriaValueText
  return usePart(props.instance, props.slot, partProps, 'input')
}
