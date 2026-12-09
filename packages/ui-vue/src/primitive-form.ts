/**
 * Vue's `fieldControl` and `hiddenInput` capabilities (01 · The primitive, rule 6): what a
 * control's root does with its Field, once for every primitive that declares them. The Field's
 * state, ids and validity reach the instance through `setField`; its label and description ids are
 * registered for the `fieldLabel` and `fieldDescription` references (rule 13); the hidden inputs
 * are the capability's slots, rendered after the root's part.
 */
import { onBeforeUnmount, onMounted, onScopeDispose, onUpdated, shallowRef, watch } from 'vue'
import type { PropType, Ref, VNode } from 'vue'
import { makeEventPreventable } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { FieldControlLink } from '@hamur/ui-dom/primitive/fieldControl'
import type {
  FieldControlParams,
  FieldLike,
  LabelableLike,
} from '@hamur/ui-dom/primitive/fieldControl'
import { useDirection } from './direction'
import {
  useGeneratedId,
  useFieldContext,
  useFieldsetContext,
  useFormContext,
  useLabelableContext,
} from './internals'
import { handlersOf, usePart } from './primitive'
import { commitEagerly } from '@hamur/ui-dom/primitive/controls'
import type { PartLife, RootCapability } from './primitive'
import { isServerRendering } from './server'
import { createStyleApplier } from './style'

export type InputRef =
  | ((input: HTMLInputElement | null) => void)
  | { current: HTMLInputElement | null }

/** A value of the instance's view that follows its changes. */
export function useSelect<T>(instance: AnyInstance, select: (view: any) => T): Ref<T> {
  const value = shallowRef(select(instance.view(undefined))) as Ref<T>
  if (!isServerRendering()) {
    onScopeDispose(
      instance.watch((tracker) => {
        value.value = select(instance.view(tracker))
      }),
    )
  }
  return value
}

/** The Field's context as the dom links read it. */
export function toFieldLike(field: ReturnType<typeof useFieldContext>): FieldLike {
  return {
    get disabled() {
      return field.disabled.value
    },
    get name() {
      return field.name.value
    },
    get state() {
      return field.state.value
    },
    get validityData() {
      return field.validityData.value
    },
    get validationMode() {
      return field.validationMode.value
    },
    focusOwnerRef: field.focusOwnerRef,
    validation: field.validation,
    registerFieldControl: field.registerFieldControl,
    setFocused: field.setFocused,
    setFilled: field.setFilled,
    setDirty: field.setDirty,
    setTouched: field.setTouched,
  }
}

/** The labelable scope as the dom links read it. */
export function toLabelableLike(
  labelable: ReturnType<typeof useLabelableContext>,
): LabelableLike & { readonly messageIds: readonly string[] } {
  return {
    get messageIds() {
      return labelable.messageIds.value
    },
    get controlId() {
      return labelable.controlId.value
    },
    get labelId() {
      return labelable.labelId.value
    },
    registerControlId: labelable.provided ? labelable.registerControlId : undefined,
    resetControlId: labelable.resetControlId,
    getDescriptionProps: labelable.getDescriptionProps,
  }
}

/**
 * The capability a control's root passes to `createParts`. The Form, Field and labelable contexts
 * are read in render; what is done with them after a commit is the instance's `FieldControlLink`.
 */
export const formControl: RootCapability<{ inputRef?: InputRef | undefined }> = {
  props: { inputRef: { type: [Object, Function] as PropType<InputRef>, default: undefined } },
  setup(instance, props, attrs, expose) {
    const { fieldControl, hiddenInput } = instance.primitive.capabilities as Record<string, any>
    const native = fieldControl.nativeValue !== undefined
    const form = useFormContext()
    const field = useFieldContext()
    const labelable = useLabelableContext()
    const { validation } = field
    const link = new FieldControlLink(instance)
    const inputRef = { current: null as HTMLInputElement | null }
    const controlRef = {
      get current() {
        return (instance.state.controlElement as HTMLElement | undefined) ?? null
      },
    }
    const setInput = (element: Element | undefined) => {
      const input = (element as HTMLInputElement | undefined) ?? null
      inputRef.current = input
      validation.inputRef.current = input
      const user = props.inputRef as InputRef | undefined
      if (typeof user === 'function') {
        user(input)
      } else if (user) {
        user.current = input
      }
    }
    expose({ rootRef: controlRef, inputRef })
    const id = useGeneratedId()
    const value = useSelect(instance, (view) => fieldControl.value(view.state, view.options))
    const fieldLike = toFieldLike(field)
    const labelableLike = toLabelableLike(labelable)
    let latest: FieldControlParams | undefined

    // The user's handler first; `preventBaseUIHandler()` skips the Field's (rule 9).
    const chain = (type: string, own: (event: Event) => void) => (event: Event) => {
      makeEventPreventable(event)
      for (const handler of handlersOf(attrs, type)) handler(event)
      if (!(event as any).baseUIHandlerPrevented) own(event)
    }
    const onFocus = chain('focus', () => link.focused(true))
    const onBlur = chain('blur', () => link.blurred())
    // A native control is its own input: its `input` event is the change, Enter validates.
    const onInput = chain('input', (event) => link.changed(event))
    const onKeydown = chain('keydown', (event) => link.keydown(event as KeyboardEvent))
    // A hidden input's style is applied by key (as React does): `invalid` grows it by hand.
    const inputs = ((hiddenInput?.slots ?? []) as string[]).map((slot) => {
      let hidden: HTMLElement | null = null
      const style = createStyleApplier(() => hidden)
      return {
        slot,
        part: usePart(
          instance,
          slot,
          'input',
          (element) => {
            hidden = (element as HTMLElement | undefined) ?? null
            style.reset()
            if (slot === 'input') setInput(element)
          },
          false,
          () => style,
        ),
      }
    })
    onMounted(() => latest && link.sync(latest))
    onUpdated(() => latest && link.sync(latest))
    // A sibling `<label for>` can mount or unmount in a render of the provider alone.
    onBeforeUnmount(labelable.subscribeUpdated(() => latest && link.sync(latest)))

    return {
      attrs(rest) {
        latest = link.prepare({
          value: value.value,
          id,
          controlId: props.id as string | undefined,
          name: props.name as string | undefined,
          disabled: props.disabled,
          labelledBy: attrs['aria-labelledby'] as string | undefined,
          ariaLabel: ((props.render as VNode | undefined)?.props?.['aria-label'] ??
            attrs['aria-label']) as string | undefined,
          field: fieldLike,
          form,
          labelable: labelableLike,
        })
        link.write(latest)
        const merged: Record<string, unknown> = { ...rest, onFocus, onBlur }
        if (!native) return merged
        for (const key in merged) {
          if (/^on(input|keydown)$/i.test(key)) delete merged[key]
        }
        return Object.assign(merged, { onInput, onKeydown })
      },
      element: native ? setInput : undefined,
      after: () => inputs.map(({ part }) => part({}, {})),
    }
  },
}

/** `formControl` for a root that is its own input: it has no `inputRef` prop. */
export const nativeFormControl: RootCapability = { ...formControl, props: {} }

/** What a group's link reads in render and after each commit (`CheckboxGroupFieldInput`). */
interface GroupInput {
  readonly id: string
  readonly field: never
  readonly form: ReturnType<typeof useFormContext>
  readonly labelable: LabelableLike & { readonly messageIds: readonly string[] }
  readonly scope: unknown
  readonly legendId?: string | undefined
}

/**
 * The capability of a group that is its Field's control: its link writes the Field's state in
 * render and registers the group once Vue committed its value. The group leaves its Field before
 * the Field publishes, as Vue's post effects run parent first.
 */
export function groupControl(
  Link: new (instance: AnyInstance) => {
    write(input: GroupInput): void
    sync(input: GroupInput): void
  },
  {
    legend = false,
    roving = false,
    scoped = true,
    labelableId = false,
    controlId,
  }: {
    legend?: boolean
    roving?: boolean
    scoped?: boolean
    labelableId?: boolean
    /** The id of the group's control, when the author may give one (called in the root's `setup`). */
    controlId?: (props: Record<string, unknown>) => { readonly value: string }
  } = {},
): RootCapability {
  return {
    props: {},
    // Roving items register as Vue builds them, before the page has them: the group binds after.
    late: roving,
    setup(instance, props, attrs) {
      const own = controlId?.(props)
      const field = useFieldContext()
      const form = useFormContext()
      const fieldset = legend ? useFieldsetContext() : undefined
      const direction = roving ? useDirection() : undefined
      const labelable = toLabelableLike(useLabelableContext())
      const link = new Link(instance)
      const id = useGeneratedId()
      const value = useSelect(instance, (view) => view.state.value)
      const disabled = () => (instance.options as { disabled?: boolean }).disabled
      const input = (): GroupInput => ({
        id: own
          ? own.value
          : labelableId
            ? (labelable.controlId ?? id)
            : ((attrs.id as string | undefined) ?? id),
        field: toFieldLike(field) as never,
        form,
        labelable,
        scope: scoped ? labelable.registerControlId : undefined,
        legendId: fieldset?.legendId.value,
      })
      let latest: GroupInput | undefined
      watch(
        () => Boolean(field.name.value) && !disabled() && !field.disabled.value,
        (enabled) => enabled || (latest && link.sync(input())),
        { flush: 'pre' },
      )
      onMounted(() => latest && link.sync(latest))
      onUpdated(() => latest && link.sync(latest))
      return {
        attrs(rest) {
          void value.value
          if (direction) {
            ;(instance.api as unknown as { setRtl(rtl: boolean): void }).setRtl(
              direction.value === 'rtl',
            )
          }
          latest = input()
          link.write(latest)
          return rest
        },
        after: () => [],
      }
    },
  }
}

/**
 * A controlled `value` held until the parent has rendered: Vue renders it in a microtask, and the
 * next event of the same task must step from it, as React's synchronous flush allows. After an
 * uncanceled change the instance gets the new value at once; once the parent rendered, its own
 * value (maybe the old one) is the truth again. `sync` is the root's `setup`'s fifth argument.
 */
export function heldValue(key = 'value') {
  const handler = `on${key.charAt(0).toUpperCase()}${key.slice(1)}Change`
  const roots = new WeakMap<object, { sync?: (() => void) | undefined; held?: unknown }>()
  return {
    before(
      props: Record<string, unknown>,
      _attrs: Record<string, unknown>,
      changes: Record<string, unknown>,
    ) {
      const held = shallowRef<{ value: unknown }>()
      const root: { sync?: (() => void) | undefined; held?: unknown } = {}
      roots.set(props, root)
      // Before the render the change causes, which has the parent's value (maybe the old one).
      watch(
        held,
        (value) => {
          if (!value) return
          held.value = undefined
          root.held = false
          root.sync?.()
        },
        { flush: 'pre' },
      )
      return () => ({
        [key]: held.value ? held.value.value : props[key],
        [handler](value: unknown, details: { isCanceled?: boolean }) {
          ;(changes[handler] as (...args: unknown[]) => void)(value, details)
          if (details.isCanceled || props[key] === undefined) return
          held.value = { value }
          root.held = true
          root.sync?.()
        },
      })
    },
    sync(props: object, update: (() => void) | undefined) {
      roots.get(props)!.sync = update
    },
    /** Whether a value is held now. */
    holding: (props: object) => Boolean(roots.get(props)?.held),
  }
}

/**
 * `formControl` for a root whose element is not its control (NumberField's and OTPField's
 * control is an input inside it): `rootRef` and `$el` are the root part's element, and its parts
 * hear of a commit as soon as their state changes (`commitEagerly`). `init` runs
 * in the root's `setup` with the props and the root's `sync`; `wrap` wraps the default slot.
 */
export function rootControl(
  extra: {
    displayName?: string
    /** When the parts hear of a commit before Vue's render: on each change of their state, or after each event. */
    eager?: 'change' | 'event'
    /** Whether they do now. */
    active?(props: Record<string, unknown>): boolean
    before?: RootCapability['before']
    init?(props: Record<string, unknown>, sync: (() => void) | undefined): void
    wrap?: ReturnType<RootCapability['setup']>['wrap']
  } = {},
): RootCapability {
  return {
    props: {},
    displayName: extra.displayName,
    late: true,
    before: extra.before,
    setup(instance, props, attrs, expose, sync) {
      extra.init?.(props, sync)
      commitEagerly(instance, extra.eager ?? 'change', () => extra.active?.(props) ?? true)
      let root: Element | undefined
      const rootRef = {
        get current() {
          return (root as HTMLElement | undefined) ?? null
        },
      }
      const control = formControl.setup(instance, props, attrs, (exposed) =>
        expose({
          ...exposed,
          rootRef,
          get $el() {
            return rootRef.current
          },
        }),
      )
      return { ...control, wrap: extra.wrap, element: (element) => void (root = element) }
    },
  }
}

/** The attributes without `names` and with `extra`, following `attrs` as it changes. */
export const withoutAttrs = (
  attrs: Record<string, any>,
  names: readonly string[],
  extra: Record<string, unknown> = {},
) =>
  new Proxy(attrs, {
    get: (target, key) =>
      key in extra
        ? extra[key as string]
        : names.includes(key as string)
          ? undefined
          : target[key as string],
    has: (target, key) => key in extra || (!names.includes(key as string) && key in target),
    ownKeys: (target) => [
      ...Reflect.ownKeys(target).filter((key) => !names.includes(key as string) && !(key in extra)),
      ...Object.keys(extra),
    ],
    getOwnPropertyDescriptor: (target, key) =>
      key in extra
        ? { value: extra[key as string], enumerable: true, configurable: true }
        : names.includes(key as string)
          ? undefined
          : Reflect.getOwnPropertyDescriptor(target, key),
  })

/**
 * The life of a button whose name is its primitive's `aria-labelledby` or its label text:
 * `aria-labelledby` is the primitive's internal prop, which the part reads from the author's
 * attributes. `strip` names the attributes the button does not take (`type`, `disabled`, `form`).
 */
export const namedButtonLife =
  (...strip: string[]): PartLife =>
  (_instance, props, attrs) => ({
    props: new Proxy(props, {
      get: (target, key) =>
        key === 'ariaLabelledby' ? attrs['aria-labelledby'] : target[key as string],
    }),
    attrs: withoutAttrs(attrs, strip),
  })

/**
 * The part of a hidden `input` slot a root renders itself (the Field's `validation.inputRef` and
 * the app's `inputRef` get its element; `invalid` grows it by hand, so its style is applied by key).
 * `committed` binds it once mounted, when its form is its ancestor (the runtime listens to it).
 */
export function useHiddenInput(
  instance: AnyInstance,
  validation: ReturnType<typeof useFieldContext>['validation'],
  inputRef: () => InputRef | undefined,
  slot = 'input',
  committed = false,
) {
  let element: HTMLInputElement | null = null
  const style = createStyleApplier(() => element)
  return usePart(
    instance,
    slot,
    'input',
    (input) => {
      element = (input as HTMLInputElement | undefined) ?? null
      style.reset()
      validation.inputRef.current = element
      const ref = inputRef()
      if (typeof ref === 'function') ref(element)
      else if (ref) ref.current = element
    },
    committed,
    () => style,
  )
}
