/**
 * What DateField, TimeField, DateTimeField, MonthField and YearField share in Vue: the Root's
 * capability (its Field side, the value text and the hidden input after it) and the Input, Segment
 * and Clear parts, which read the instance of whichever of the five Roots they are placed in.
 */
import {
  createTextVNode,
  getCurrentInstance,
  h,
  inject,
  onMounted,
  onUpdated,
  provide,
  shallowRef,
  watch,
} from 'vue'
import type { InjectionKey, PropType, ShallowRef, VNode } from 'vue'
import { dateFieldPrimitive, dateFieldTags } from '@hamur/ui-dom/date-field'
import { checkDateFieldControlled } from '@hamur/ui-dom/dateField'
import type { DateFieldController } from '@hamur/ui-dom/dateField'
import {
  SegmentFieldLink,
  getSegmentFieldSegment,
  segmentFieldModel,
} from '@hamur/ui-dom/segment-field'
import type { SegmentFieldApi, SegmentFieldInput } from '@hamur/ui-dom/segment-field'
import { useDirection } from './direction'
import {
  useBaseUiId,
  useFieldContext,
  useFieldsetContext,
  useFormContext,
  useLabelableContext,
} from './internals'
import { createParts, instanceKey, useOption, usePart, useSelect } from './primitive'
import type { PartLife, RootCapability } from './primitive'
import { toFieldLike, toLabelableLike, useHiddenInput } from './primitive-form'
import type { InputRef } from './primitive-form'

/**
 * What a picker gives the Root it renders as its field: it is the field's host. Without a host a
 * Root stands alone.
 */
export interface SegmentFieldHost {
  /** Whether an element outside the Root counts as inside it (the picker's popup). */
  isFocusInside?: ((element: Element | null) => boolean) | undefined
  /** Receives the Root's element as it attaches and detaches. */
  onRoot?: ((element: HTMLElement | null) => void) | undefined
  /** Receives the controller of the instance once it exists. */
  onController?: ((controller: DateFieldController) => void) | undefined
}

export const SegmentFieldHostKey: InjectionKey<SegmentFieldHost | undefined> =
  Symbol('SegmentFieldHost')

const nameOptions = new WeakMap<object, ShallowRef<Record<string, unknown>>>()
const readNames = (attrs: Record<string, unknown>) => ({
  'aria-label': attrs['aria-label'],
  'aria-labelledby': attrs['aria-labelledby'],
})
const selectValue = (state: { value: unknown }) => state.value
const selectValueText = (state: unknown, options: unknown) =>
  segmentFieldModel(state, options).valueText
const selectSegments = (state: unknown, options: unknown) =>
  segmentFieldModel(state, options).segments
const selectModel = (state: unknown, options: unknown) => segmentFieldModel(state, options)

/**
 * The Root of a segment field: it is its Field's control (`SegmentFieldLink`), renders the value
 * text and the hidden input after its element, and provides its instance to the shared parts. The
 * author's `aria-label` and `aria-labelledby` and the text direction are options the Root reads.
 */
export const segmentFieldRoot: RootCapability<{ inputRef?: InputRef | undefined }> = {
  props: { inputRef: { type: [Object, Function] as PropType<InputRef>, default: undefined } },
  outside:
    'Base UI: DateFieldRootContext is missing. Field parts must be placed within <DateField.Root>, <TimeField.Root> or <DateTimeField.Root>.',
  before(props, attrs) {
    const direction = useDirection()
    const host = inject(SegmentFieldHostKey, undefined)
    const named = shallowRef(readNames(attrs))
    nameOptions.set(props, named)
    return () => ({
      ...named.value,
      direction: direction.value,
      isFocusInside: host?.isFocusInside,
    })
  },
  setup(instance, props, attrs, expose) {
    const field = useFieldContext()
    const form = useFormContext()
    const labelable = useLabelableContext()
    const fieldset = useFieldsetContext()
    const host = inject(SegmentFieldHostKey, undefined)
    provide(instanceKey(dateFieldPrimitive), instance)
    provide(SegmentFieldHostKey, undefined)
    const link = new SegmentFieldLink(instance)
    const generated = useBaseUiId()
    const value = useSelect(instance, selectValue)
    const text = useOption(instance, selectValueText)
    const named = nameOptions.get(props)!
    const labelableLike = Object.create(toLabelableLike(labelable), {
      messageIds: { get: () => labelable.messageIds.value },
    })
    const input = () =>
      ({
        id: (attrs.id as string | undefined) ?? generated.value,
        field: toFieldLike(field),
        form,
        labelable: labelableLike,
        scope: undefined,
        legendId: fieldset?.legendId.value,
      }) as unknown as SegmentFieldInput
    let latest: SegmentFieldInput | undefined
    const sync = () => latest && link.sync(latest)
    onMounted(sync)
    onUpdated(sync)
    // The field leaves its Field before the Field publishes: Vue runs parents' post effects first.
    watch(
      () => props.disabled || field.disabled.value,
      (disabled) => disabled && latest && link.sync(input()),
      { flush: 'pre' },
    )

    const kind = instance.primitive.name
    const unit = kind === 'month-field' ? 'month' : kind === 'year-field' ? 'year' : undefined
    if (unit && !host) {
      const vm = getCurrentInstance()!
      const check = () => {
        const given = vm.vnode.props ?? {}
        checkDateFieldControlled({
          kind: unit,
          controlled: props.value !== undefined,
          hasValueChangeHandler: given.onValueChange != null || given['onUpdate:value'] != null,
          readOnly: Boolean(props.readOnly),
        })
      }
      onMounted(check)
      watch(() => [props.value === undefined, props.readOnly], check)
    }
    host?.onController?.((instance.api as unknown as SegmentFieldApi).controller)

    const valueText = usePart(instance, 'valueText', 'span')
    const hiddenInput = useHiddenInput(
      instance,
      field.validation,
      () => props.inputRef as InputRef | undefined,
      'hiddenInput',
      true,
    )
    let root: HTMLElement | null = null
    expose({
      get $el() {
        return root
      },
    })
    return {
      attrs(rest) {
        void value.value
        const next = readNames(attrs)
        const last = named.value
        if (
          next['aria-label'] !== last['aria-label'] ||
          next['aria-labelledby'] !== last['aria-labelledby']
        ) {
          named.value = next
        }
        latest = input()
        link.write(latest)
        return rest
      },
      element(element) {
        root = (element as HTMLElement | undefined) ?? null
        host?.onRoot?.(root)
      },
      after: () => [
        valueText({}, {}, () => [createTextVNode(text.value) as unknown as VNode]),
        hiddenInput({}, {}),
      ],
    }
  },
}

/** The Input renders one Segment per segment of the model unless the author renders them. */
const inputLife: PartLife<
  {},
  {
    default?: (slot: {
      segments: ReturnType<typeof selectSegments>
      state: { focused: boolean; invalid: boolean }
    }) => VNode[]
  }
> = (instance) => {
  const segments = useOption(instance, selectSegments)
  return {
    children: (slot) => (slotProps) =>
      slot
        ? (slot as unknown as (context: unknown) => VNode[])({
            ...slotProps,
            segments: segments.value,
          })
        : segments.value.map((segment) => h(segmentParts.Segment, { key: segment.index, segment })),
  }
}

/** A literal is a `span` with its text unless the author gives children; the rest is an `input`. */
const segmentLife: PartLife = (instance, props) => {
  const model = useOption(instance, selectModel)
  const current = () => getSegmentFieldSegment(model.value, props.segment as never)
  return {
    tag: () => (current().editable ? 'input' : 'span'),
    children: (slot) =>
      slot ??
      (() => (current().editable ? [] : [createTextVNode(current().text) as unknown as VNode])),
  }
}

/** Clear calls its default slot with its state, as before: its fields and `state`. */
const clearLife: PartLife = () => ({
  children: (slot) => slot && (({ state }) => slot({ ...state, state })),
})

const segmentFieldLives = {
  input: inputLife,
  segment: segmentLife,
  clear: clearLife,
}

/**
 * The parts of DateField, which every segment field shares: its Root and the Input, Segment and
 * Clear the other four use too.
 */
export const segmentParts = createParts(
  dateFieldPrimitive,
  dateFieldTags,
  segmentFieldRoot,
  segmentFieldLives,
)
