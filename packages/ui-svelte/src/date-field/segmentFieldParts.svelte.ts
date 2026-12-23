import { getContext, setContext, untrack } from 'svelte'
import type { FieldSegment } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { checkDateFieldControlled } from '@hamur/ui-dom/dateField'
import {
  SegmentFieldLink,
  getSegmentFieldSegment,
  segmentFieldModel,
} from '@hamur/ui-dom/segment-field'
import type { SegmentFieldApi, SegmentFieldInput } from '@hamur/ui-dom/segment-field'
import { useDirection } from '../internals/direction.svelte'
import {
  useFieldContext,
  useFieldsetContext,
  useFormContext,
  useIdScope,
  useLabelableContext,
} from '../internals/internals.svelte'
import { provideInstance, useInstance, useSelect } from '../internals/primitive.svelte'
import { useView } from '../internals/primitive-form.svelte'

type Props = Record<string | symbol, any>

/** The name the five fields' Roots provide their instance under: the parts they share look it up. */
const FAMILY = 'date-field'
const focusInsideKey = Symbol('segment-field-focus-inside')

/**
 * What a picker's Control and a range's Inputs give the field they render: whether an element
 * outside the Root still counts as inside it when focus moves there. Read by the Root's options.
 */
export const provideFocusInside = (get: () => ((element: Element | null) => boolean) | undefined) =>
  setContext(focusInsideKey, get)

const segmentOptions = (uid: string, rest: () => Props) => {
  useIdScope(uid)
  const direction = useDirection()
  const inside = getContext<(() => ((element: Element | null) => boolean) | undefined) | undefined>(
    focusInsideKey,
  )
  return () => ({
    'aria-label': rest()['aria-label'],
    'aria-labelledby': rest()['aria-labelledby'],
    direction: direction.value,
    isFocusInside: inside?.(),
  })
}

/** The warning for a `value` without `onValueChange`: the instance does not see the author's callback. */
function checkControlled(kind: 'month' | 'year', authored: () => Props) {
  const controlled = untrack(() => authored().value !== undefined)
  $effect(() =>
    checkDateFieldControlled({
      kind,
      controlled,
      hasValueChangeHandler: authored().onValueChange !== undefined,
      readOnly: authored().readOnly ?? false,
    }),
  )
}

/** The options the Root fills from its context and its attributes (the primitive's `internal` ones). */
export const useDateFieldRootOptions = segmentOptions
export const useTimeFieldRootOptions = segmentOptions
export const useDurationFieldRootOptions = segmentOptions
export const useDateTimeFieldRootOptions = segmentOptions
export function useMonthFieldRootOptions(uid: string, authored: () => Props, rest: () => Props) {
  checkControlled('month', authored)
  return segmentOptions(uid, rest)
}
export function useYearFieldRootOptions(uid: string, authored: () => Props, rest: () => Props) {
  checkControlled('year', authored)
  return segmentOptions(uid, rest)
}

/**
 * The Root is its Field's control: the link registers the value and follows each commit. It
 * provides the instance to the parts the five fields share, and keeps `inputRef` and the names
 * (the instance's options) off the group's element.
 */
export function useSegmentFieldRoot(
  instance: AnyInstance,
  uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  provideInstance(instance, FAMILY)
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const fieldset = useFieldsetContext()
  const link = new SegmentFieldLink(instance)
  const value = useView(instance, (view) => view.state.value)
  const revision = useView(instance, (view) => view.state.revision)
  const input = $derived({
    id: (restProps().id as string | undefined) ?? `base-ui-${uid}`,
    field,
    form,
    labelable,
    scope: undefined,
    legendId: fieldset?.legendId,
  } as unknown as SegmentFieldInput)
  if (instance.host.env === 'server') link.write(untrack(() => input))
  else {
    $effect.pre(() => link.write(input))
    $effect(() => {
      void [value.value, revision.value, options(), labelable.labelId, input]
      // The label registers in the same flush: the link reads its id through a write first.
      untrack(() => (link.write(input), link.sync(input)))
    })
  }
  return () => {
    const {
      inputRef: _inputRef,
      'aria-label': _label,
      'aria-labelledby': _labelledBy,
      ...rest
    } = restProps()
    return rest
  }
}

const MISSING =
  'Base UI: DateFieldRootContext is missing. Field parts must be placed within <DateField.Root>, <TimeField.Root> or <DateTimeField.Root>.'

/** The instance of the field the part is placed in, or the error a part outside a Root throws. */
export function useSegmentFieldInstance() {
  const instance = useInstance(FAMILY)
  if (!instance) throw new Error(MISSING)
  return instance
}

/** The api's controller: a range's Clear clears both inputs through it. */
export const segmentFieldController = (instance: AnyInstance) =>
  (instance.api as unknown as SegmentFieldApi).controller

/** A part that has nothing of its own beside the instance: the Input and the Clear. */
export function useSegmentFieldPart(slotProps: () => Props, rest: () => Props) {
  useSegmentFieldInstance()
  return { slot: slotProps, rest }
}

/** Every segment and literal of the model, in the locale's order. */
export const selectSegments = (state: unknown, options: unknown) =>
  segmentFieldModel(state, options).segments

/** The model's current segment for the one a Segment was given (it may be from an earlier render). */
export function useSegmentFieldSegment(segment: () => FieldSegment) {
  const model = useSelect(useSegmentFieldInstance(), segmentFieldModel)
  return {
    get segment() {
      return getSegmentFieldSegment(model.value, segment())
    },
  }
}

export const selectValueText = (state: unknown, options: unknown) =>
  segmentFieldModel(state, options).valueText
