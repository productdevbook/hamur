import type { RegisteredInputs } from '@hamur/ui-core/field'
import { isResetValue, notifyFormControlChange } from '@hamur/ui-core/form-controls'
import type { AnyInstance, FieldControlApi } from '@hamur/ui-core/primitive/index'
import { fieldStateOf } from './fieldControl'
import type { FieldControlInput, FieldLike, LabelableLike } from './fieldControl'

/** What a group's root read in its render. */
export interface GroupFieldInput {
  /** The group's id in its Field: the author's `id`, else a generated one. */
  readonly id: string
  readonly field: FieldLike & {
    readonly validation: {
      getInputControl(): HTMLElement | null
      readonly registeredInputs: RegisteredInputs
    }
  }
  readonly form: FieldControlInput['form']
  readonly labelable: LabelableLike
  /** The renderer's labelable scope: a control in the same scope does not own its control id. */
  readonly scope: unknown
  /** The id that names the group when no Field label does (a Fieldset's legend). */
  readonly legendId?: string | undefined
}

/** How a kind of group is its Field's control. */
export interface GroupFieldKind {
  /** The value the group registers, validates and compares. */
  value(instance: AnyInstance): unknown
  /** Whether the group registers with the Field, and under which name. */
  registration(
    instance: AnyInstance,
    field: FieldLike,
    disabled: boolean,
  ): { enabled: boolean; name: string | undefined }
  /** The value a submitted form gets from the group's inputs in that form. */
  formValue(value: unknown, form: HTMLFormElement | null, inputs: RegisteredInputs): unknown
  filled(value: unknown): boolean
  dirty(value: unknown, initialValue: unknown): boolean
  /** Whether the group sets the Field filled as it mounts, not only on a change. */
  readonly fillsOnMount: boolean
  /** Whether the group clears the labelable scope's control id (a Field label names it by id). */
  readonly clearsControlId: boolean
  /** The name whose errors a change clears. */
  errorsName(instance: AnyInstance, field: FieldLike): string | undefined
  /** Runs before a change validates: the Field reads the validity of the inputs, which must be the new value's. */
  beforeValidate?(instance: AnyInstance, value: unknown): void
  /** Runs after a change of the value the Field saw. */
  changed?(instance: AnyInstance, value: unknown): void
  /** The element a Form focuses when the group is invalid; the representative input by default. */
  control?(instance: AnyInstance): HTMLElement | null
}

type Reference = 'fieldLabel' | 'fieldDescription'

/**
 * A group's side of its Field (CheckboxGroup, RadioGroup), for a renderer whose root reads its
 * Field, Form and labelable contexts in render (`write`) and gives the link what it read once per
 * commit (`sync`): the group is the Field's control, registered with the value its inputs submit;
 * it sets the filled and dirty state and validates on change. `dispose()` runs on the instance's
 * `destroy()` and undoes the registrations.
 */
export class GroupFieldLink {
  private input: GroupFieldInput | undefined
  private value: unknown
  private registered: unknown[] | undefined
  private readonly released: Partial<Record<Reference, [string | undefined, () => void]>> = {}
  private readonly source = Symbol()
  private readonly controlSource = Symbol()
  private readonly controlRef: { readonly current: HTMLElement | null }

  constructor(
    protected readonly instance: AnyInstance,
    private readonly kind: GroupFieldKind,
  ) {
    const control = () =>
      kind.control
        ? kind.control(instance)
        : (this.input?.field.validation.getInputControl() ?? null)
    this.controlRef = {
      get current() {
        return control()
      },
    }
  }

  private get api() {
    return this.instance.api as unknown as FieldControlApi & { setScope?(scope: unknown): void }
  }

  /** The render's writes into the instance: the Field's state, the references' ids, the scope. */
  write(input: GroupFieldInput) {
    const { labelable } = input
    this.writeField(input)
    this.api.setScope?.(input.scope)
    this.instance.part('fieldLabel' as never).register(this.labelledBy(input))
    this.instance.part('fieldDescription' as never).register(this.describedBy(labelable))
  }

  /** The Field's state into the instance, written once per render. */
  protected writeField(input: GroupFieldInput) {
    this.api.setField(fieldStateOf(input.field, input.id, undefined), input.field, input.form)
  }

  sync(next: GroupFieldInput) {
    const last = this.input
    if (!last) this.instance.own(() => this.dispose())
    this.input = next
    const { field, form, labelable } = next
    const { kind, instance } = this
    const value = kind.value(instance)
    const disabled = Boolean(
      field.disabled || (instance.options as { disabled?: boolean }).disabled,
    )

    if (kind.clearsControlId && last?.labelable.registerControlId !== labelable.registerControlId) {
      last?.labelable.registerControlId?.(this.controlSource, undefined)
      labelable.registerControlId?.(this.controlSource, null)
    }
    if (last && last.field.registerFieldControl !== field.registerFieldControl) {
      last.field.registerFieldControl(this.source, undefined)
    }
    const { enabled, name } = kind.registration(instance, field, disabled)
    const key = [field.registerFieldControl, enabled, next.id, name, value]
    if (!this.registered?.every((part, index) => Object.is(part, key[index]))) {
      this.registered = key
      field.registerFieldControl(
        this.source,
        enabled
          ? {
              controlRef: this.controlRef,
              id: next.id,
              name,
              value,
              getValue: this.getValue,
              isDirty: (current: unknown, initial: unknown) => kind.dirty(current, initial),
            }
          : undefined,
      )
    }
    const changed = last !== undefined && !Object.is(this.value, value)
    if (
      kind.fillsOnMount &&
      (!last || !Object.is(this.value, value) || last.field.setFilled !== field.setFilled)
    ) {
      field.setFilled(kind.filled(value))
    }
    if (changed) {
      const errors = kind.errorsName(instance, field)
      if (!isResetValue(instance, value) && errors) form.clearErrors(errors)
      field.setDirty(kind.dirty(value, field.validityData.initialValue))
      if (!kind.fillsOnMount) field.setFilled(kind.filled(value))
      kind.beforeValidate?.(instance, value)
      field.validation.change(value)
      kind.changed?.(instance, value)
      notifyFormControlChange(instance)
    }
    this.value = value
    this.register('fieldLabel', this.labelledBy(next))
    this.register('fieldDescription', this.describedBy(labelable))
  }

  /** The value a submitted form gets: the group's, limited to its inputs in that form. */
  private readonly getValue = () => {
    const { input } = this
    const value = this.kind.value(this.instance)
    if (!input) return value
    const form = (input.form.elementRef?.current ?? null) as HTMLFormElement | null
    return this.kind.formValue(value, form, input.field.validation.registeredInputs)
  }

  dispose() {
    const { input } = this
    if (!input) return
    input.field.registerFieldControl(this.source, undefined)
    if (this.kind.clearsControlId)
      input.labelable.registerControlId?.(this.controlSource, undefined)
    for (const reference of ['fieldLabel', 'fieldDescription'] as const) {
      this.released[reference]?.[1]()
      this.released[reference] = undefined
    }
    this.registered = undefined
    this.input = undefined
  }

  private labelledBy(input: GroupFieldInput) {
    return input.labelable.labelId ?? input.legendId
  }

  private describedBy(labelable: LabelableLike) {
    return labelable.getDescriptionProps({})['aria-describedby']
  }

  private register(reference: Reference, id: string | undefined) {
    const current = this.released[reference]
    if (current && current[0] === id) return
    current?.[1]()
    this.released[reference] = [id, this.instance.part(reference as never).register(id)]
  }
}
