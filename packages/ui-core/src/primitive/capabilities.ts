import { toNativeEvent } from '../events'
import { trackFormControl } from '../form-controls'
import { ref } from './define'
import type { AnyInstance, AttrFn, Behavior, PartContext, SlotDef } from './types'

type Get<T> = (state: any, options: any) => T

export interface HiddenInputConfig<St = any, Op = any> {
  readonly type: 'checkbox' | 'radio' | 'text' | 'hidden' | 'number' | 'range'
  /** The controlled key a checkbox or radio input changes. */
  readonly key?: string | undefined
  /** The slot the input stands for: its focus moves there. Defaults to `root`. */
  readonly control?: string | undefined
  /** Whether a checkbox or radio input is checked. */
  readonly checked?: ((state: St, options: Op) => boolean) | undefined
  /** The submitted name. */
  readonly name?: ((state: St, options: Op) => string | undefined) | undefined
  /** The submitted value. */
  readonly value?: ((state: St, options: Op) => string | undefined) | undefined
  /** Submitted under `name` by a second, `type="hidden"` input while the control is off. */
  readonly uncheckedValue?: ((state: St, options: Op) => string | undefined) | undefined
  /** Whether the input's change is refused (a read-only control). */
  readonly readOnly?: ((options: Op) => boolean) | undefined
  /** Moves the input's focus to the control. Defaults to `control.focus()`. */
  readonly focus?: ((control: HTMLElement) => void) | undefined
}

/** The elements a hidden input's handlers reach: the input and the control it stands for. */
export interface HiddenInputState {
  inputElement: HTMLInputElement | undefined
  controlElement: HTMLElement | undefined
}

export interface HiddenInputApi {
  /** Records a bound element under its state key; returns the release. */
  attachElement(key: keyof HiddenInputState, element: Element): () => void
  /** Runs the input's change: the controlled key takes `value`, with the change's event. */
  changeHiddenInput(value: unknown, event: Event): void
}

const BOX = 'clip-path:inset(50%);overflow:hidden;white-space:nowrap;border:0;padding:0;'
// A named input is 1px off-screen; an unnamed one is pinned at zero size until `invalid`.
const NAMED = `${BOX}width:1px;height:1px;margin:-1px;position:absolute`
const PINNED = `${BOX}width:0;height:0;margin:0;position:fixed;top:0;left:0`

/** The `style` of a hidden form input: 1px off-screen when named, else pinned at zero size. */
export const hiddenInputStyle = (named: boolean) => (named ? NAMED : PINNED)

// The `change` a click produces has no modifier keys; the click before it has them.
const clicks = new WeakMap<EventTarget, Event>()

/** The event a hidden input's `change` reports: the click before it, which has the modifier keys. */
export const getHiddenInputEvent = (input: EventTarget, event: Event) => clicks.get(input) ?? event

const attach = (part: PartContext<any, any, HiddenInputApi>, key: keyof HiddenInputState) =>
  part.api.attachElement(key, part.el)

/**
 * The hidden form input a control submits (Switch, Checkbox, Radio, Slider): a renderer capability
 * (rule 6). It adds the `input` slot (and `uncheckedInput` with `uncheckedValue`), which each
 * renderer renders after the control's part, in the order of `capability.slots`, without presence
 * animation.
 */
export function hiddenInput<St = any, Op = any>(
  config: HiddenInputConfig<St, Op>,
): Behavior<{}, HiddenInputState, HiddenInputApi> {
  const { type, key, checked, uncheckedValue } = config
  const control = config.control ?? 'root'
  const name: Get<string | undefined> = config.name ?? (() => undefined)
  const input: SlotDef = {
    attrs: {
      type,
      tabindex: '-1',
      'aria-hidden': 'true',
      name,
      style: (state, options) => (name(state, options) ? NAMED : PINNED),
      ...(config.value && { value: config.value }),
      ...(checked && {
        checked: (state: St, options: Op) => (checked(state, options) ? '' : undefined),
      }),
    },
    on: {
      click(event, { el }) {
        clicks.set(el, toNativeEvent(event))
        // The click the control forwards must not reach ancestors a second time.
        event.stopPropagation()
      },
      invalid(_, { el }) {
        // Chrome shows no validation message for a zero-size input.
        ;(el as HTMLElement).style.width = '1px'
        ;(el as HTMLElement).style.height = '1px'
      },
      focus(_, { state }) {
        const target = state.controlElement as HTMLElement | undefined
        if (target) (config.focus ?? ((el: HTMLElement) => el.focus()))(target)
      },
      change(event, { el, state, options, api }) {
        const target = el as HTMLInputElement
        if (key && !config.readOnly?.(options)) {
          api.changeHiddenInput(target.checked, clicks.get(el) ?? event)
        }
        if (checked) target.checked = checked(state, options)
      },
    },
    bind: (_, part) => attach(part, 'inputElement'),
  }
  const slots: Record<string, SlotDef> = {
    [control]: { bind: (_, part) => attach(part, 'controlElement') },
    input,
  }
  if (uncheckedValue) {
    slots.uncheckedInput = {
      attrs: { type: 'hidden', name, value: uncheckedValue },
      present: (state, options) =>
        !checked?.(state, options) &&
        !!name(state, options) &&
        uncheckedValue(state, options) !== undefined,
    }
  }
  return {
    name: 'hiddenInput',
    capability: {
      name: 'hiddenInput',
      control,
      slots: uncheckedValue ? ['uncheckedInput', 'input'] : ['input'],
    },
    state: () => ({ inputElement: undefined, controlElement: undefined }),
    api: (context) => ({
      attachElement(stateKey, element) {
        context.set(stateKey, element)
        return () => {
          if (context.state[stateKey] === element) context.set(stateKey, undefined)
        }
      },
      changeHiddenInput(value, event) {
        ;(context.change as (key: string, value: unknown, init: object) => boolean)(key!, value, {
          reason: 'none',
          event,
        })
      },
    }),
    slots,
  }
}

/** What the renderer reads from its Field and writes into the instance (`setField`). */
export interface FieldState {
  readonly disabled: boolean
  /** The field's name, which wins over the control's own. */
  readonly name: string | undefined
  readonly touched: boolean
  readonly dirty: boolean
  readonly valid: boolean | null
  readonly filled: boolean
  readonly focused: boolean
  /** The control's own generated id. */
  readonly id: string | undefined
  /** The id of the labelable element, which a Field label's `for` names. */
  readonly controlId: string | undefined
}

export const FIELD_STATE: FieldState = {
  disabled: false,
  name: undefined,
  touched: false,
  dirty: false,
  valid: null,
  filled: false,
  focused: false,
  id: undefined,
  controlId: undefined,
}

export interface FieldControlConfig<St = any, Op = any> {
  /** The slot that is the field's control. Defaults to `root`. */
  readonly slot?: string | undefined
  /** The hidden input's slot, which carries the description and validity too. */
  readonly input?: string | undefined
  /** Other slots that carry the field's state and its data attributes (a thumb). */
  readonly parts?: readonly string[] | undefined
  /** The value the Field registers and validates. */
  readonly value: (state: St, options: Op) => unknown
  /** The slot whose element a Field label names (`controlId`): the control or the input. */
  readonly labelable?: ((options: Op) => string) | undefined
  /**
   * The controlled key whose value is the slot's own element's, a native text control (Input): the
   * element is the control and its input, keeps its value while uncontrolled, and its `input`,
   * Enter and blur reach the Field as Field.Control's did (`changeValue` runs `on<Key>Change`).
   */
  readonly nativeValue?: string | undefined
  /**
   * Whether an author's `aria-label` replaces the Field label's `aria-labelledby` (Switch, as
   * upstream's `useAriaLabelledBy`). `false` renders both (Input, as Field.Control). Default `true`.
   */
  readonly ariaLabelWins?: boolean | undefined
  /**
   * Whether the control ignores user interaction (its own, a group's or a Field.Item's disabled):
   * it then renders no `aria-invalid`, does not register with the Field and ignores its blur, as
   * with the Field's `disabled`. Default `options.disabled`.
   */
  readonly disabled?: ((state: St, options: Op) => boolean) | undefined
  /**
   * Whether a group is the Field's control (a checkbox in a CheckboxGroup): the control then does
   * not register with the Field, set its filled or dirty state, or validate on change.
   */
  readonly grouped?: ((state: St) => boolean) | undefined
  /**
   * With `grouped`, a control whose group also owns the Field's blur and its input (a Radio, whose
   * RadioGroup touches, validates and holds `validation.inputRef`): the control sets the Field
   * filled when its value holds as it mounts, clears `validation.inputRef` while it holds the
   * control's input, and its blur only ends the focus, and only while this returns false (no
   * group mounted).
   */
  readonly groupBlur?: ((state: St) => boolean) | undefined
  /**
   * Whether the control owns the control id of its labelable scope (`scope`, the renderer's
   * `registerControlId`), not a group rendered in the same scope. Default `true`.
   */
  readonly ownsControlId?: ((state: St, scope: unknown) => boolean) | undefined
  /**
   * The hidden input's registration with the Field's validation (`registerInput`), with the value
   * the group submits it under; `undefined` registers nothing.
   */
  readonly registration?:
    | ((state: St, options: Op) => { readonly value: string | undefined } | undefined)
    | undefined
  /**
   * Whether the `id` option is the root's own id (Slider's group), never the control id; unlike
   * `ownsControlId`, which picks between the labelable scope's id and this control's. Default
   * `false`.
   */
  readonly idOnRoot?: boolean | undefined
  /**
   * Whether the parts own the field's focus (a slider's thumbs, through `fieldScope()`): the
   * control's own focus and blur then leave the Field alone.
   */
  readonly focusParts?: boolean | undefined
  /**
   * Whether the value sets the field's filled state (`false` leaves it alone), or, as a function,
   * whether the value fills it (NumberField's `0`). Default `true`: `Boolean(value)`.
   */
  readonly filled?: boolean | ((value: unknown) => boolean) | undefined
  /**
   * Whether a form reset puts the default value back; the slot that stands for the control in its
   * form, when that is not `slot` (a Combobox's, whose input can be in the popup).
   */
  readonly formReset?: boolean | string | undefined
  /**
   * The control id when no labelable scope or `id` option gives one, from the base of the ids the
   * control generates. Default `` `${id}-control` ``; NumberField's input takes the base itself.
   */
  readonly defaultControlId?: ((id: string) => string) | undefined
}

/** The control's elements, which a native control records itself (`hiddenInput` otherwise). */
export interface FieldControlElements {
  inputElement: HTMLInputElement | undefined
  controlElement: HTMLElement | undefined
}

export interface FieldControlApi {
  /**
   * Writes the renderer's Field values; equal values write nothing. `scope` is the Field itself
   * (its setters and validation), which `fieldScope()` returns to the parts' handlers.
   */
  setField(field: FieldState, scope?: unknown, form?: unknown): void
  /** The Field the renderer last passed to `setField`, read by parts that own its focus. */
  fieldScope(): unknown
  /** The Form the renderer last passed to `setField` (its `clearErrors`). */
  fieldForm(): unknown
  /**
   * Holds the change validation of the next value change (a blur that validated it already),
   * until a change the Field validates on change (NumberField's input).
   */
  holdFieldChange(held: boolean): void
  /** Whether the next value change's validation is held. */
  fieldChangeHeld(): boolean
  /** A native control: its element's new value, with the change's event; false if canceled. */
  changeValue?(value: string, event: Event): boolean
}

// Per instance, not per api: an api built again (a kept instance's, after `destroy()`) reads the
// Field the renderer wrote before it.
const fieldLinks = new WeakMap<object, { scope: unknown; form: unknown; held: boolean }>()

const isInvalid =
  (disabled: (state: any, options: any) => boolean): AttrFn<any, any, any> =>
  (state, options) =>
    state.field.valid === false && !state.field.disabled && !disabled(state, options)
      ? 'true'
      : undefined

const flag =
  (key: 'touched' | 'dirty' | 'filled' | 'focused'): AttrFn<any, any, any> =>
  (state) =>
    state.field[key] ? '' : undefined

/**
 * Connects a control to its Field (rule 6, rule 13): the root's `aria-labelledby` and the
 * control's and input's `aria-describedby` are `ref` entries to the `fieldLabel` and
 * `fieldDescription` slots, whose ids the renderer registers from its Field (they render no
 * part); the field's state and data attributes come from the `field` state key, which the renderer
 * writes with `setField`. Each renderer implements the Field side once.
 */
export function fieldControl<St = any, Op = any>(
  config: FieldControlConfig<St, Op>,
): Behavior<{}, { field: FieldState } & Partial<FieldControlElements>, FieldControlApi> {
  const slot = config.slot ?? 'root'
  const labelable = config.labelable ?? (() => slot)
  const { nativeValue } = config
  const inForm = typeof config.formReset === 'string' ? config.formReset : slot
  const track = (el: Element, part: PartContext<any, any, any, any>) => {
    const { instance } = part as { instance?: AnyInstance }
    return instance && trackFormControl(instance, el as HTMLElement)
  }
  const invalid = isInvalid(config.disabled ?? ((_, options) => options.disabled))
  const styled: SlotDef = {
    attrs: {
      'data-touched': flag('touched'),
      'data-dirty': flag('dirty'),
      'data-filled': flag('filled'),
      'data-focused': flag('focused'),
      'data-valid': (state) => (state.field.valid === true ? '' : undefined),
      'data-invalid': (state) => (state.field.valid === false ? '' : undefined),
    },
    state: ({ field }) => ({
      touched: field.touched,
      dirty: field.dirty,
      valid: field.valid,
      filled: field.filled,
      focused: field.focused,
    }),
  }
  const slots: Record<string, SlotDef> = {
    [slot]: {
      ...styled,
      attrs: {
        id: (state, options) =>
          labelable(options) === slot ? state.field.controlId : state.field.id,
        'aria-labelledby': ref('fieldLabel'),
        'aria-describedby': ref('fieldDescription'),
        'aria-invalid': invalid,
        ...styled.attrs,
      },
      bind(el, part) {
        const detach =
          nativeValue === undefined
            ? undefined
            : (part.api as { attachControl(el: Element): () => void }).attachControl(el)
        const untrack = inForm === slot ? track(el, part) : undefined
        return () => {
          untrack?.()
          detach?.()
        }
      },
    },
    fieldLabel: { present: () => false },
    fieldDescription: { present: () => false },
  }
  for (const name of config.parts ?? []) slots[name] = styled
  if (config.input) {
    const input = config.input
    slots[input] = {
      attrs: {
        id: (state, options) => (labelable(options) === input ? state.field.controlId : undefined),
        'aria-describedby': ref('fieldDescription'),
        'aria-invalid': invalid,
      },
    }
  }
  if (inForm !== slot) slots[inForm] = { ...slots[inForm], bind: track }
  return {
    name: 'fieldControl',
    capability: {
      name: 'fieldControl',
      slot,
      value: config.value,
      labelable,
      nativeValue,
      ariaLabelWins: config.ariaLabelWins ?? true,
      grouped: config.grouped,
      groupBlur: config.groupBlur,
      disabled: config.disabled,
      ownsControlId: config.ownsControlId,
      registration: config.registration,
      idOnRoot: config.idOnRoot,
      focusParts: config.focusParts,
      filled: config.filled,
      formReset: config.formReset,
      defaultControlId: config.defaultControlId,
    },
    state: () => ({
      field: FIELD_STATE,
      ...(nativeValue && { inputElement: undefined, controlElement: undefined }),
    }),
    api: (context) => {
      const instance = (context as { instance: object }).instance
      let link = fieldLinks.get(instance)
      if (!link)
        fieldLinks.set(instance, (link = { scope: undefined, form: undefined, held: false }))
      const kept = link
      return {
        setField(field, scope, form) {
          if (scope !== undefined) kept.scope = scope
          if (form !== undefined) kept.form = form
          const current = context.state.field as unknown as Record<string, unknown>
          for (const name in field) {
            if (!Object.is(current[name], field[name as keyof FieldState])) {
              context.set('field', field)
              return
            }
          }
        },
        fieldScope: () => kept.scope,
        fieldForm: () => kept.form,
        holdFieldChange(held) {
          kept.held = held
        },
        fieldChangeHeld: () => kept.held,
        ...(nativeValue && {
          changeValue: (value: string, event: Event) =>
            (context.change as (key: string, value: unknown, init: object) => boolean)(
              nativeValue,
              value,
              { reason: 'none', event },
            ),
          attachControl(element: Element) {
            context.set('inputElement', element as HTMLInputElement)
            context.set('controlElement', element as HTMLElement)
            // A renderer that sets the `autofocus` attribute (not `focus()` itself) gets the focus it asks for.
            if ((element as HTMLInputElement).autofocus) (element as HTMLElement).focus()
            return () => {
              if (context.state.controlElement !== element) return
              context.set('inputElement', undefined)
              context.set('controlElement', undefined)
            }
          },
        }),
      }
    },
    slots,
  }
}
