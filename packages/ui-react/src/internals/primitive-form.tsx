'use client'
/**
 * React's `fieldControl` and `hiddenInput` capabilities (01 · The primitive, rule 6): what a
 * control's root does with its Field, once for every primitive that declares them. The Field's
 * state, ids and validity reach the instance through `setField`; its label and description ids are
 * registered for the `fieldLabel` and `fieldDescription` references (rule 13); the hidden inputs
 * are the capability's slots, rendered after the root's part.
 */
import type * as React from 'react'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { makeEventPreventable } from '@hamur/ui-core/props'
import { FieldControlLink } from '@hamur/ui-dom/primitive/fieldControl'
import { holdWrites, rootId, usePart, useSelect } from './primitive'
import type { RootCapability } from './primitive'
import { useFieldRootContext } from './field-root-context/FieldRootContext'
import { useFormContext } from './form-context/FormContext'
import { useLabelableContext } from './labelable-provider/LabelableContext'
import { NOOP } from './noop'
import { resolveRenderedAriaLabel } from './resolveRenderedAriaLabel'

type Handler = ((event: any) => void) | undefined

function HiddenInput(props: { instance: AnyInstance; slot: string; refs?: [unknown, unknown] }) {
  const ref = useMergedRefs(props.refs?.[0] as React.Ref<Element>, props.refs?.[1] as never)
  return usePart(props.instance, props.slot, { ref }, 'input')
}

const links = new WeakMap<AnyInstance, FieldControlLink>()
const linkOf = (instance: AnyInstance) => {
  if (!links.has(instance)) links.set(instance, new FieldControlLink(instance))
  return links.get(instance)!
}

/**
 * The capability a control's root passes to `createParts`. The Form, Field and labelable contexts
 * are read here; what is done with them after a commit is the instance's `FieldControlLink`.
 */
export const formControl: RootCapability = (instance, options, props) => {
  const { fieldControl, hiddenInput } = instance.primitive.capabilities as Record<string, any>
  const { inputRef, onFocus, onBlur, ...rest } = props
  const form = useFormContext()
  const field = useFieldRootContext()
  const labelable = useLabelableContext()
  const value = useSelect(instance, fieldControl.value)
  const link = linkOf(instance)
  const params = link.prepare({
    value,
    id: `base-ui-${rootId(instance)}`,
    controlId: options.id as string | undefined,
    name: options.name as string | undefined,
    disabled: options.disabled,
    labelledBy: rest['aria-labelledby'] as string | undefined,
    ariaLabel: resolveRenderedAriaLabel(rest),
    field,
    form,
    labelable: {
      ...labelable,
      registerControlId:
        labelable.registerControlId === NOOP ? undefined : labelable.registerControlId,
    },
  })
  holdWrites(instance, () => link.write(params))

  // The user's handler first; `preventBaseUIHandler()` skips the Field's (rule 9).
  const chain = (user: Handler, own: (event: any) => void) => (event: any) => {
    makeEventPreventable(event)
    user?.(event)
    if (!event.baseUIHandlerPrevented) own(event)
  }
  return {
    props: {
      ...rest,
      onFocus: chain(onFocus as Handler, () => link.focused(true)),
      onBlur: chain(onBlur as Handler, () => link.blurred()),
      // A native control (Input) is its own input, and React's `onChange` is its `input` event.
      ...(fieldControl.nativeValue && {
        ref: [rest.ref, field.validation.inputRef],
        onChange: chain(rest.onChange as Handler, (event) => link.changed(event.nativeEvent)),
        onKeyDown: chain(rest.onKeyDown as Handler, (event) => link.keydown(event)),
      }),
    },
    after: ((hiddenInput?.slots ?? []) as string[]).map((slot) => (
      <HiddenInput
        key={slot}
        instance={instance}
        slot={slot}
        refs={slot === 'input' ? [inputRef, field.validation.inputRef] : undefined}
      />
    )),
    commit: () => link.sync(params),
    // The props are new on each render: the label lookup runs after every commit of the root.
    deps: [props, value, form, field, labelable],
  }
}
