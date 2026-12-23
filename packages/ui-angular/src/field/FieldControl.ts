import {
  DestroyRef,
  Directive,
  ElementRef,
  afterEveryRender,
  afterNextRender,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  output,
  untracked,
} from '@angular/core'
import type { Signal } from '@angular/core'
import { createChangeEventDetails, fieldValidityMapping, REASONS } from '@hamur/ui-core'
import type { ChangeEventDetails, FieldRootState, Props } from '@hamur/ui-core'
import { FieldEnter } from '@hamur/ui-dom/primitive/fieldControl'
import { trackFormControl } from '@hamur/ui-core/form-controls'
import { slotMark } from '@hamur/ui-core/primitive/index'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { primitive as INPUT } from '@hamur/ui-core/input/primitive'
import { useValueChanged } from '../internals/reactiveHost'
import { injectFieldContext, useFieldFocus } from '../internals/fieldContext'
import { injectFormContext } from '../internals/formContext'
import { ATTRS, useHostProps } from '../internals/hostProps'
import type { ClassNameInput, StyleInput } from '../internals/hostProps'
import { injectLabelable } from '../internals/labelable'
import { useLabelableId, useRegisterFieldControl } from '../internals/labelableHooks'

export interface FieldControlValueChangeEvent {
  value: string
  details: ChangeEventDetails
}

const EVENTS = ['input', 'focus', 'blur', 'keydown'] as const

/** The input of a Field. Apply it to an `input` (or `textarea`) inside `hamurFieldRoot`. */
@Directive({
  selector: '[hamurFieldControl]',
  exportAs: 'hamurFieldControl',
})
export class FieldControl {
  readonly id = input<string | undefined>(undefined)
  readonly name = input<string | undefined>(undefined)
  readonly value = input<string | number | undefined>(undefined)
  readonly defaultValue = input<string | number | undefined>(undefined)
  readonly disabled = input(false, { transform: booleanAttribute })
  readonly autoFocus = input(false, { transform: booleanAttribute })
  readonly className = input<ClassNameInput<FieldRootState>>(undefined)
  readonly styleFn = input<StyleInput<FieldRootState>>(undefined)

  readonly valueChange = output<FieldControlValueChangeEvent>()

  /** The id the control registers with its labelable scope. */
  protected readonly controlId: Signal<string | undefined>

  /** The state the control renders with. */
  protected readonly controlRenderState: Signal<FieldRootState>

  /** The value of an attribute the template wrote on the control. Read it after the first render. */
  protected readonly templateAttribute: (name: string) => string | null

  /** What a part built on the control (Password Input's Input) adds to its state. */
  protected controlState(): Record<string, unknown> {
    return {}
  }

  /** Whether a part built on the control is disabled by its own root. */
  protected controlDisabled(): boolean {
    return false
  }

  /** Props of a part built on the control that the template's attributes replace. */
  protected controlDefaults(): Props {
    return {}
  }

  /** Props of a part built on the control that replace the template's attributes. */
  protected controlProps(): Props {
    return {}
  }

  /** The value of a part built on the control whose root holds it (Search Field's Input). */
  protected controlValue(): string | number | undefined {
    return this.value()
  }

  /** What a part built on the control shows instead of its value for now (an IME composition). */
  protected controlShownValue(): string | null {
    return null
  }

  constructor() {
    const host = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement
    const field = injectFieldContext()
    const { validation, validityData } = field
    const form = injectFormContext()
    const labelable = injectLabelable()
    const givenValue = () => untracked(() => this.controlValue())

    const isDisabled = computed(
      () => Boolean(field.disabled()) || this.disabled() || this.controlDisabled(),
    )
    const name = computed(() => field.name() ?? this.name())
    const state = computed(() => ({
      ...field.state(),
      disabled: isDisabled(),
      ...this.controlState(),
    }))
    this.controlRenderState = state
    const id = useLabelableId({ id: this.id })
    this.controlId = id
    const isControlled = () => this.controlValue() !== undefined
    const serializedValue = () => {
      const value = this.controlValue()
      return value == null ? undefined : String(value)
    }

    validation.inputRef.current = host

    const syncFilled = () => {
      const value = untracked(serializedValue) ?? validation.inputRef.current?.value
      if (value !== undefined) {
        field.setFilled(value !== '')
      }
    }
    afterNextRender(syncFilled)

    useValueChanged(serializedValue, () => {
      const value = untracked(serializedValue)
      if (value === undefined) {
        return
      }
      // Validation reads the element's validity, and this runs before the host props write the value.
      const shown = untracked(() => this.controlShownValue()) ?? value
      if (host.value !== shown) {
        host.value = shown
      }
      form.clearErrors(untracked(name))
      field.setDirty(value !== (untracked(validityData).initialValue ?? ''))
      validation.change(value)
    })

    const focus = useFieldFocus(
      field,
      () => isDisabled(),
      () => host,
    )
    const setFocused = focus.track
    const enter = new FieldEnter()
    const destroyRef = inject(DestroyRef)
    destroyRef.onDestroy(enter.clear)
    afterNextRender(() => {
      // The input as its form's controls know one: the primitive, with what this directive holds.
      const control = {
        primitive: INPUT,
        api: {},
        get state() {
          return { inputElement: host, field: { name: untracked(name) } }
        },
        get options() {
          return { value: givenValue() }
        },
      }
      destroyRef.onDestroy(trackFormControl(control as unknown as AnyInstance, host))
      focus.reclaim()
      if (untracked(this.autoFocus)) {
        host.focus()
      }
    })
    afterEveryRender(() => {
      // A controlled value the parent rejected must not stay in the DOM.
      const controlled = untracked(() => this.controlShownValue() ?? serializedValue())
      if (untracked(isControlled) && host.value !== controlled) {
        host.value = controlled ?? ''
      }
    })

    const hostProps = useHostProps({
      owner: this,
      selector: [
        'hamurFieldControl',
        'hamurInput',
        'hamurPasswordInputInput',
        'hamurSearchFieldInput',
        'hamurTextareaAutosize',
      ],
      element: host,
      state,
      mapping: fieldValidityMapping,
      className: this.className,
      style: this.styleFn,
      events: EVENTS,
      props: () => [
        slotMark(INPUT, 'root'),
        this.controlDefaults(),
        {
          id: id(),
          disabled: isDisabled(),
          name: name(),
          'aria-labelledby': labelable.labelId(),
          ...(isControlled()
            ? { value: this.controlShownValue() ?? this.controlValue() }
            : { defaultValue: this.defaultValue() }),
          onInput: (event: Event) => {
            const target = event.currentTarget as HTMLInputElement
            const inputValue = target.value
            const details = createChangeEventDetails(REASONS.none, event)
            this.valueChange.emit({ value: inputValue, details })

            // Controlled values sync from the `value` input instead.
            if (isControlled()) {
              return
            }

            // `validation.change` reads the dirty marker, so update dirty before validating.
            field.setDirty(inputValue !== (untracked(validityData).initialValue ?? ''))
            field.setFilled(inputValue !== '')

            if (!event.defaultPrevented && !details.isCanceled) {
              form.clearErrors(untracked(name))
              validation.change(inputValue)
            }
          },
          onFocus: () => {
            setFocused(true)
          },
          onBlur: (event: Event) => {
            field.setTouched(true)
            setFocused(false)

            if (untracked(field.validationMode) === 'onBlur') {
              const inputValue = (event.currentTarget as HTMLInputElement).value
              validation.commit(inputValue)

              if (isControlled()) {
                // Controlled blur handlers can normalize the value before this microtask runs.
                queueMicrotask(() => {
                  const nextValue = validation.inputRef.current?.value
                  if (
                    nextValue !== undefined &&
                    nextValue !== inputValue &&
                    nextValue !== (untracked(validityData).initialValue ?? '')
                  ) {
                    validation.commit(nextValue)
                  }
                })
              }
            }
          },
          onKeyDown: (event: KeyboardEvent) => enter.keydown(host, { field, form }, event),
        },
        ATTRS,
        (merged) => validation.getValidationProps(isDisabled(), merged),
        this.controlProps(),
      ],
    })
    this.templateAttribute = hostProps.externalAttribute

    // After the host props: the DOM must have the new `defaultValue` before filled state is read.
    effect(() => {
      void [serializedValue(), this.defaultValue()]
      untracked(syncFilled)
    })

    // After the host props: the control's initial value (`defaultValue`) must be in the DOM when it registers.
    useRegisterFieldControl({
      controlRef: validation.inputRef,
      id,
      value: serializedValue,
      getValue: () => validation.inputRef.current?.value,
      enabled: () => !isDisabled(),
      name: this.name,
    })
  }
}
