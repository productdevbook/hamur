/**
 * Solid's `fieldControl` and `hiddenInput` capabilities (01 · The primitive, rule 6): what a
 * control's root does with its Field, once for every primitive that declares them. The Field's
 * state, ids and validity reach the instance through `setField`; its label and description ids are
 * registered for the `fieldLabel` and `fieldDescription` references (rule 13); the hidden inputs
 * are the capability's slots, rendered after the root's part.
 */
import {
  createComponent,
  createEffect,
  createRenderEffect,
  merge,
  omit,
  onCleanup,
  untrack,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import { makeEventPreventable } from '@hamur/ui-core/props'
import {
  NativeControl,
  fieldStateOf,
  fieldValueChanged,
  isFieldFilled,
} from '@hamur/ui-dom/primitive/fieldControl'
import { invoke, useSelect } from './primitive'
import { useRegistered } from './useRegistered'
import { SlotPart } from './slotPart'
import type { RootCapability } from './primitive'
import {
  useAriaLabelledBy,
  useFieldContext,
  useFormContext,
  useLabelableContext,
  useLabelableId,
  useRegisterFieldControl,
  useSetFieldFocused,
  useValueChanged,
} from './field'
import { useBaseUiId } from './ids'
import { applyRefs } from './refs'

const text = (value: unknown) => (typeof value === 'string' ? value : undefined)
const NO = Symbol('no registration')

const capability =
  (inside?: string): RootCapability =>
  (instance, options, props) => {
    const { fieldControl, hiddenInput } = instance.primitive.capabilities as Record<string, any>
    const form = useFormContext()
    const field = useFieldContext()
    const labelable = useLabelableContext()
    const disabled = () => Boolean(field.disabled) || Boolean(options.disabled)
    const controlRef: { current: HTMLElement | null } = { current: null }
    if (inside) {
      Object.defineProperty(controlRef, 'current', {
        get: () => (instance.state as { controlElement?: HTMLElement }).controlElement ?? null,
        set() {},
      })
    }
    const inputRef: { current: HTMLInputElement | null } = { current: null }
    const setFocused = fieldControl.focusParts ? () => {} : useSetFieldFocused(disabled, controlRef)
    const id = useBaseUiId()
    const owns = useSelect(
      instance,
      (state) => fieldControl.ownsControlId?.(state, labelable.registerControlId) ?? true,
    )
    const controlId = useLabelableId({
      id: () => (fieldControl.idOnRoot ? undefined : options.id),
      enabled: owns,
    })
    const grouped = useSelect(instance, (state) => fieldControl.grouped?.(state) ?? false)
    const native = fieldControl.nativeValue && new NativeControl(instance, { field, form }, true)
    const value = useSelect(instance, fieldControl.value)

    useRegisterFieldControl({
      controlRef: fieldControl.focusParts ? field.validation.inputRef : controlRef,
      id,
      value,
      getValue: native && (() => inputRef.current?.value),
      enabled: () => !disabled() && !grouped(),
      name: () => options.name,
    })
    const initial = useSelect(instance, (_, o) => o.defaultValue)
    if (fieldControl.filled !== false) {
      createEffect(
        () => [value(), initial()] as const,
        ([next]) => {
          if (!untrack(grouped))
            field.setFilled(isFieldFilled(fieldControl.filled, next, inputRef.current?.value))
          else if (fieldControl.groupBlur && next) field.setFilled(true)
        },
      )
    }
    useValueChanged(value, (next) => {
      if (next !== undefined && !grouped())
        fieldValueChanged(instance, { field, form }, options.name, next)
    })

    // A label of the hidden input names the control when the input is the labelable element.
    const fromInput = () => fieldControl.labelable(options) !== fieldControl.slot
    // The label is looked up once the input carries the new id, which the instance applies a tick after.
    const appliedId = useSelect(instance, (state) => state.inputElement && state.field.controlId)
    const labelledBy = useAriaLabelledBy({
      explicit: () => text(props['aria-labelledby']),
      labelId: () => labelable.labelId,
      source: () => (instance.state.inputElement as HTMLElement | undefined) ?? inputRef.current,
      enabled: fromInput,
      sourceId: () => (fromInput() ? appliedId() : undefined),
      ariaLabel: () => (fieldControl.ariaLabelWins ? text(props['aria-label']) : undefined),
    })

    const fieldState = () => fieldStateOf(field, id(), controlId() ?? undefined)
    instance.api.setField(untrack(fieldState), field, form)
    createRenderEffect(fieldState, (next) => instance.api.setField(next, field, form), {
      defer: true,
    })
    const described = () => labelable.getDescriptionProps({})['aria-describedby']
    useRegistered(() => instance.part('fieldLabel' as never), labelledBy)
    useRegistered(() => instance.part('fieldDescription' as never), described)

    const registered = useSelect(
      instance,
      (s, o) => (fieldControl.registration?.(s, o) ?? { value: NO }).value,
    )
    createEffect(registered, (next) =>
      next !== NO && inputRef.current
        ? field.validation.registerInput?.(inputRef.current, { controlRef, value: next })
        : undefined,
    )

    // The user's handler first; `preventBaseUIHandler()` skips the Field's (rule 9).
    const chain = (name: string, own: (event: any) => void) => (event: any) => {
      makeEventPreventable(event)
      invoke(props[name], event)
      if (!event.baseUIHandlerPrevented) own(event)
    }
    const setControl = (element: HTMLElement | null) => {
      controlRef.current = element
    }
    const owned = !fieldControl.groupBlur
    onCleanup(() => owned && (field.validation.inputRef.current = null))
    const setInput = (element: HTMLInputElement | null) => {
      inputRef.current = element
      if (owned) field.validation.inputRef.current = element
      applyRefs(
        untrack(() => options.inputRef),
        element,
      )
    }
    const events = native?.props(chain, options)
    const hiddenParts = () =>
      ((hiddenInput?.slots ?? (inside ? [inside] : [])) as string[]).map((slot) =>
        createComponent(SlotPart, {
          instance,
          slot,
          tag: 'input',
          ref: slot === (inside ?? 'input') ? setInput : undefined,
        }),
      )
    let hidden: JSX.Element[] | undefined
    return {
      props: merge(omit(props, 'ref', 'inputRef', 'onFocus', 'onBlur', 'children'), events, {
        // Read through `merge`, a part's children would follow every change of the props.
        get children() {
          return inside ? [props.children, (hidden ??= hiddenParts())] : props.children
        },
        get ref() {
          return [setControl, native && setInput, ...[props.ref].flat()]
        },
        [inside ? 'onFocusIn' : 'onFocus']: chain('onFocus', () => setFocused(true)),
        [inside ? 'onFocusOut' : 'onBlur']: chain('onBlur', () => {
          if (grouped() && fieldControl.groupBlur)
            return fieldControl.groupBlur(instance.state) || setFocused(false)
          if (!(inputRef.current ?? (instance.state as any).inputElement)) return
          if (disabled() || fieldControl.focusParts) return
          field.setTouched(true)
          setFocused(false)
          if (field.validationMode !== 'onBlur') return
          if (native) native.blurred()
          else field.validation.commit(fieldControl.value(instance.state, instance.options))
        }),
      }),
      after: inside ? undefined : hiddenParts,
    }
  }

export const formControl = capability()
export const formattedControl = capability('input')
/** `formControl` for a root whose control is inside it, with the hidden input of the given slot. */
export const insideControl = (slot: string) => capability(slot)
