'use client'
import * as React from 'react'
import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import { checkDateFieldControlled } from '@hamur/ui-dom/dateField'
import { SegmentFieldLink, segmentFieldModel } from '@hamur/ui-dom/segment-field'
import type { SegmentFieldInput } from '@hamur/ui-dom/segment-field'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import { createParts, holdWrites, memo, rootId, usePart, useSelect } from '../primitive'
import type { RootCapability } from '../primitive'
import { useDirection } from '../direction-context/DirectionContext'
import { useFieldRootContext } from '../field-root-context/FieldRootContext'
import { useFormContext } from '../form-context/FormContext'
import { useLabelableContext } from '../labelable-provider/LabelableContext'
import { useFieldsetRootContext } from '../../fieldset/root/FieldsetRootContext'
import { NOOP } from '../noop'

/**
 * The instance of the segment field the parts are placed in. DateField, TimeField, DateTimeField,
 * MonthField and YearField share their Input, Segment and Clear, so the five Roots provide it.
 */
export const SegmentFieldContext = React.createContext<AnyInstance | null>(null)

export function useSegmentFieldInstance() {
  const instance = React.useContext(SegmentFieldContext)
  if (!instance) {
    throw new Error(
      'Base UI: DateFieldRootContext is missing. Field parts must be placed within <DateField.Root>, <TimeField.Root> or <DateTimeField.Root>.',
    )
  }
  return instance
}

export const selectSegmentFieldModel = (state: unknown, options: unknown) =>
  segmentFieldModel(state, options)
const selectValue = (state: { value: unknown }) => state.value
const selectValueText = (state: unknown, options: unknown) =>
  segmentFieldModel(state, options).valueText

const linkOf = memo((instance: AnyInstance) => new SegmentFieldLink(instance))

/** The visually hidden text that completes the group's name: the value in words. */
function ValueText(props: { instance: AnyInstance }) {
  const text = useSelect(props.instance, selectValueText)
  return usePart(props.instance, 'valueText', { children: text }, 'span')
}

/** The native input that carries the value and its validity: the Field validates it. */
function HiddenInput(props: {
  instance: AnyInstance
  inputRef: React.Ref<HTMLInputElement> | undefined
}) {
  const { validation } = useFieldRootContext()
  const ref = useMergedRefs(props.inputRef, validation.inputRef)
  return usePart(
    props.instance,
    'hiddenInput',
    // The input only mirrors the value; React wants a handler beside the controlled `value`.
    { ref, onChange: NOOP, suppressHydrationWarning: true },
    'input',
  )
}

/** The Root's Field side, the parts' instance, and the value text and hidden input after it. */
const segmentFieldCapability: RootCapability = (instance, _options, props) => {
  const { inputRef, children, ...rest } = props
  const field = useFieldRootContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const fieldset = useFieldsetRootContext(true)
  const value = useSelect(instance, selectValue)
  const link = linkOf(instance)
  const input = {
    id: (rest.id as string | undefined) ?? `base-ui-${rootId(instance)}`,
    field,
    form,
    labelable,
    scope: undefined,
    legendId: fieldset?.legendId,
  } as unknown as SegmentFieldInput
  holdWrites(instance, () => link.write(input))
  return {
    props: {
      ...rest,
      children: (
        <SegmentFieldContext.Provider value={instance}>
          {children as React.ReactNode}
        </SegmentFieldContext.Provider>
      ),
    },
    after: [
      <ValueText key="value-text" instance={instance} />,
      <HiddenInput
        key="hidden-input"
        instance={instance}
        inputRef={inputRef as React.Ref<HTMLInputElement> | undefined}
      />,
    ],
    commit: () => link.sync(input),
    deps: [rest.id, value, field, form, labelable, fieldset?.legendId],
  }
}

/** The Root of a segment field's primitive, with the renderer's text direction. */
export const createSegmentFieldRoot = memo(function createSegmentFieldRoot(primitive: Primitive) {
  const { Root } = createParts(primitive, { root: 'div' }, segmentFieldCapability) as unknown as {
    Root: React.FC<Record<string, unknown>>
  }
  return function SegmentFieldRoot(props: object) {
    return <Root {...props} direction={useDirection()} />
  }
})

/** MonthField's and YearField's warning for a `value` without `onValueChange`. */
export function useControlledCheck(
  kind: 'month' | 'year',
  props: { value?: unknown; onValueChange?: unknown; readOnly?: boolean | undefined },
) {
  const controlled = props.value !== undefined
  const hasValueChangeHandler = props.onValueChange !== undefined
  const readOnly = props.readOnly ?? false
  React.useEffect(() => {
    checkDateFieldControlled({ kind, controlled, hasValueChangeHandler, readOnly })
  }, [kind, controlled, hasValueChangeHandler, readOnly])
}
