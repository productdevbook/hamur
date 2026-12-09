'use client'
/**
 * React's `radioParent` capability (rule 6): the enclosing RadioGroup's instance is linked
 * (`setGroup`), whose value and roving focus the radio reads, and the Field and Field.Item reach
 * the instance through `setParent`, before `formControl` reads them for the Field.
 */
import * as React from 'react'
import { NO_RADIO_PARENT } from '@hamur/ui-dom/radio'
import type { RadioApi } from '@hamur/ui-dom/radio'
import { radioGroupPrimitive } from '@hamur/ui-dom/radio-group'
import { useFieldRootContext } from '../../internals/field-root-context/FieldRootContext'
import { holdWrites, instanceContext } from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'
import { formControl } from '../../internals/primitive-form'
import { useFieldItemContext } from '../../field/item/FieldItemContext'

export const radioParent: RootCapability = (instance, options, props) => {
  const group = React.useContext(instanceContext(radioGroupPrimitive))
  const { setTouched } = useFieldRootContext()
  const { disabled: itemDisabled } = useFieldItemContext()
  holdWrites(instance, () => {
    const api = instance.api as RadioApi
    api.setGroup(group ?? undefined)
    api.setParent({ ...NO_RADIO_PARENT, itemDisabled, setFieldTouched: setTouched })
  })
  return formControl(instance, options, props)
}
