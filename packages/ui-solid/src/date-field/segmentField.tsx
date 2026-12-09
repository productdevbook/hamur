import {
  createComponent,
  createContext,
  createEffect,
  createRenderEffect,
  merge,
  omit,
  onCleanup,
  untrack,
  useContext,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import { checkDateFieldControlled } from '@hamur/ui-dom/dateField'
import { fieldStateOf } from '@hamur/ui-dom/primitive/fieldControl'
import { SegmentFieldLink, segmentFieldModel, segmentFieldTags } from '@hamur/ui-dom/segment-field'
import type { SegmentFieldInput } from '@hamur/ui-dom/segment-field'
import { useDirection } from '../direction-provider'
import { useFieldsetContext } from '../fieldset/context'
import { useFieldContext, useFormContext, useLabelableContext } from '../internals/field'
import { useBaseUiId } from '../internals/ids'
import { createParts, usePart, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'

/**
 * The instance of the segment field the parts are placed in. DateField, TimeField, DateTimeField,
 * MonthField and YearField share their Input, Segment and Clear, so the five Roots provide it.
 */
const SegmentFieldContext = createContext<AnyInstance | null>(null)

export function useSegmentFieldInstance() {
  const instance = useContext(SegmentFieldContext)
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

/** The visually hidden text that completes the group's name: the value in words. */
function ValueText(props: { instance: AnyInstance }) {
  const text = useSelect(props.instance, selectValueText)
  return usePart(
    props.instance,
    'valueText',
    {
      get children() {
        return text()
      },
    },
    'span',
  )
}

/** The native input that carries the value and its validity: the Field validates it. */
function HiddenInput(props: { instance: AnyInstance; inputRef: unknown }) {
  const { validation } = useFieldContext()
  onCleanup(() => {
    validation.inputRef.current = null
  })
  return usePart(
    props.instance,
    'hiddenInput',
    {
      get ref() {
        return [validation.inputRef, props.inputRef] as never
      },
    },
    'input',
  )
}

/** The Root's Field side, the parts' instance, and the value text and hidden input after it. */
const segmentFieldCapability: RootCapability = (instance, options, props) => {
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const fieldset = useFieldsetContext()
  const value = useSelect(instance, selectValue)
  const link = new SegmentFieldLink(instance)
  const id = useBaseUiId(() => props.id as string | undefined)
  const input = {
    get id() {
      return id()
    },
    field,
    form,
    labelable,
    scope: undefined,
    get legendId() {
      return fieldset?.legendId
    },
  } as unknown as SegmentFieldInput
  const describedBy = () => labelable.getDescriptionProps({})['aria-describedby']
  const write = () => untrack(() => link.write(input))
  write()
  createRenderEffect(
    () =>
      [
        fieldStateOf(field, input.id, undefined),
        labelable.labelId,
        labelable.messageIds[labelable.messageIds.length - 1],
        describedBy(),
        input.legendId,
      ] as const,
    write,
    { defer: true },
  )
  createEffect(
    () =>
      [
        value(),
        input.id,
        options.name,
        options.disabled,
        field.name,
        field.disabled,
        labelable.labelId,
        describedBy(),
        input.legendId,
      ] as const,
    () => untrack(() => link.sync(input)),
  )
  const rest = omit(props, 'inputRef')
  return {
    props: merge(rest, {
      get children() {
        return (state: unknown) =>
          createComponent(SegmentFieldContext, {
            value: instance,
            get children() {
              const children = props.children
              return typeof children === 'function' && children.length
                ? (children as (state: unknown) => JSX.Element)(state)
                : (children as JSX.Element)
            },
          })
      },
    }),
    after: () => [
      createComponent(ValueText, { instance }),
      createComponent(HiddenInput, {
        instance,
        get inputRef() {
          return props.inputRef
        },
      }),
    ],
  }
}

const roots = new Map<Primitive, ReturnType<typeof createParts>['Root']>()

/** The Root of a segment field's primitive, with the renderer's text direction. */
export function createSegmentFieldRoot(primitive: Primitive) {
  let root = roots.get(primitive)
  if (!root) {
    root = (
      createParts(primitive, { root: segmentFieldTags.root }, segmentFieldCapability, () => {
        const direction = useDirection()
        return () => ({ direction: direction() })
      }) as unknown as { Root: NonNullable<typeof root> }
    ).Root
    roots.set(primitive, root)
  }
  return root
}

/** MonthField's and YearField's warning for a `value` without `onValueChange`. */
export function useControlledCheck(
  kind: 'month' | 'year',
  props: { value?: unknown; onValueChange?: unknown; readOnly?: boolean | undefined },
) {
  createEffect(
    () => ({
      controlled: props.value !== undefined,
      hasValueChangeHandler: props.onValueChange !== undefined,
      readOnly: props.readOnly ?? false,
    }),
    (options) => {
      checkDateFieldControlled({ kind, ...options })
    },
  )
}
