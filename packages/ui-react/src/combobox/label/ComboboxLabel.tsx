'use client'
import * as React from 'react'
import { error } from '@hamur/ui-utils/error'
import { SafeReact } from '@hamur/ui-utils/safeReact'
import type { ComboboxRuntime } from '@hamur/ui-dom/popups/comboboxRuntime'
import type { BaseUIComponentProps } from '../../internals/types'
import type { FieldRoot } from '../../field/root/FieldRoot'
import { usePart, useSelect } from '../../internals/primitive'
import { useLabel } from '../../internals/labelable-provider/useLabel'
import { getDefaultLabelId } from '../../utils/resolveAriaLabelledBy'
import { useComboboxInstance } from '../root/useComboboxInstance'

const insideOf = (state: { inputInsidePopup: boolean }) => state.inputInsidePopup

/**
 * An accessible label that is automatically associated with the combobox trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxLabel(props: ComboboxLabel.Props & React.RefAttributes<HTMLDivElement>) {
  const instance = useComboboxInstance()
  const runtime = instance.api as unknown as ComboboxRuntime
  const inside = useSelect(instance, insideOf)
  const rootId = (instance.options as { id?: string }).id
  const { id: _ignored, ...rest } = props as ComboboxLabel.Props & { id?: string }

  if (process.env.NODE_ENV !== 'production') {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    React.useEffect(() => {
      if (!runtime.store.state.inputElement || inside) return
      const message =
        '<Combobox.Label> labels <Combobox.Trigger> only. ' +
        'When <Combobox.Input> is the form control, use a native <label> or <Field.Label> instead.'
      error(`${message}${SafeReact.captureOwnerStack?.() || ''}`)
    }, [runtime, inside])
  }

  const labelProps = useLabel({
    id: getDefaultLabelId(rootId),
    fallbackControlId: runtime.store.state.triggerElement?.id ?? (inside ? rootId : undefined),
    setLabelId(next) {
      runtime.setLabelId(typeof next === 'function' ? next(runtime.store.state.labelId) : next)
    },
  })
  return usePart(instance, 'label', { ...rest, ...labelProps }, 'div')
}

export interface ComboboxLabelState extends FieldRoot.State {}

export interface ComboboxLabelProps extends Omit<
  BaseUIComponentProps<'div', ComboboxLabelState>,
  'id'
> {}

export namespace ComboboxLabel {
  export type State = ComboboxLabelState
  export type Props = ComboboxLabelProps
}
