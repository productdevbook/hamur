/**
 * Svelte's `fieldControl` and `hiddenInput` capabilities (01 · The primitive, rule 6): what a
 * control's root does with its Field, once for every primitive that declares them. The Field's
 * state and ids reach the instance through `setField`; the Field label's and description's ids are
 * registered for the `fieldLabel` and `fieldDescription` references (rule 13); the hidden inputs
 * are the capability's slots, which the generated root renders after its part (`HiddenInput`).
 */
import { tick, untrack } from 'svelte'
import { createSubscriber } from 'svelte/reactivity'
import type { AnyInstance, Primitive, SlotName } from '@hamur/ui-core/primitive/index'
import { makeEventPreventable } from '@hamur/ui-core/props'
import { FieldControlLink } from '@hamur/ui-dom/primitive/fieldControl'
import {
  useBaseUiId,
  useFieldContext,
  useFormContext,
  useIdScope,
  useLabelableContext,
} from './internals.svelte'
import { beforeEagerCommit, memo, normalizeProps } from './primitive.svelte'
import type { RootProps } from './primitive.svelte'

type Props = Record<string | symbol, any>
type InputRef = { current: HTMLInputElement | null } | ((element: HTMLInputElement | null) => void)

/** The props a form control's root takes beside the primitive's options. */
export type ControlRootProps<P extends Primitive, K extends SlotName<P> = never> = RootProps<
  P,
  K
> & {
  /** A ref to the hidden `<input>`. Its `current` is set while the input is mounted. */
  inputRef?: InputRef | undefined
}

/**
 * A value of the instance's view read in a component: it changes when what `select` read does.
 * `select` must be stable.
 */
export function useView<T>(
  instance: AnyInstance,
  select: (view: { state: any; options: any }) => T,
): { readonly value: T } {
  const subscribe = createSubscriber((update) => {
    let first = true
    let last: T
    return instance.watch((tracker) => {
      const next = select(instance.view(tracker))
      if (!first && !Object.is(next, last)) update()
      first = false
      last = next
    })
  })
  const value = $derived.by(() => {
    subscribe()
    return select(instance.view(undefined))
  })
  return {
    get value() {
      return value
    },
  }
}

/**
 * The Field side of a control's root: the dom's `FieldControlLink` does it from what this reads,
 * once per commit (`write` before it, `sync` after), and its `focus`, `blur`, and, for a native
 * control (Input), `input` and `keydown` after the author's handlers. A control whose parts own
 * the Field's focus (`focusParts`) takes the link for the rest.
 */
export function useFormControl(
  instance: AnyInstance,
  uid: string,
  options: () => Record<string, any>,
  restProps: () => Props,
  inputRefProp: () => InputRef | undefined = () => undefined,
) {
  useIdScope(uid)
  const rest = memo(() => normalizeProps(restProps()))
  const { fieldControl } = instance.primitive.capabilities as Record<string, any>
  const form = useFormContext()
  const field = useFieldContext()
  const labelable = useLabelableContext()
  const link = new FieldControlLink(instance)
  const id = useBaseUiId()
  const value = useView(instance, (view) => fieldControl.value(view.state, view.options))
  const scope = {
    get controlId() {
      return labelable.controlId
    },
    get labelId() {
      return labelable.labelId
    },
    registerControlId: labelable.provided ? labelable.registerControlId : undefined,
    resetControlId: labelable.resetControlId,
    getDescriptionProps: labelable.getDescriptionProps,
  }
  // What a `render` element carries: read after each commit, since the snippet is opaque.
  let renderedLabel = $state.raw<string | undefined>()
  let hiddenInput = $state.raw<HTMLInputElement | null>(null)
  const build = (shown: unknown) => {
    const current = options()
    const props = rest()
    return link.prepare({
      value: shown,
      id: id.value,
      controlId: current.id,
      name: current.name,
      disabled: current.disabled,
      labelledBy: props['aria-labelledby'],
      ariaLabel: props['aria-label'] ?? renderedLabel,
      field,
      form,
      labelable: scope,
    })
  }
  const params = $derived.by(() => build(value.value))
  // An eager commit (a parts's `watchProps`) runs before the effect below: the Field has the new value first.
  beforeEagerCommit(instance, () =>
    untrack(() => link.sync(build(fieldControl.value(instance.state, instance.options)))),
  )
  if (instance.host.env === 'server') link.write(untrack(() => params))
  else {
    $effect.pre(() => {
      const next = params
      untrack(() => link.write(next))
    })
    $effect(() => {
      const next = params
      void hiddenInput
      untrack(() => {
        const element = instance.state.controlElement as HTMLElement | undefined
        renderedLabel = element?.getAttribute('aria-label') ?? undefined
        link.sync(next)
        // The input's `id` reaches the DOM a microtask after the state that names it.
        if (next.findLabel && hiddenInput && hiddenInput.id !== next.fieldState.controlId) {
          void tick().then(() => hiddenInput && link.sync(next))
        }
      })
    })
  }

  const chain = (name: string, own: (event: any) => void) => (event: any) => {
    makeEventPreventable(event)
    rest()[name]?.(event)
    if (!event.baseUIHandlerPrevented) own(event)
  }
  const native = fieldControl.nativeValue !== undefined
  const hidden = (instance.primitive.capabilities as Record<string, any>).hiddenInput
  const gates = new Map<string, { readonly value: boolean }>()
  for (const slot of hidden?.slots ?? []) {
    const { present } = instance.primitive.slots[slot as never]
    if (present.length) {
      gates.set(
        slot,
        useView(instance, (view) => present.every((rule) => rule(view.state, view.options, {}))),
      )
    }
  }
  return {
    shows: (slot: string) => gates.get(slot)?.value ?? true,
    rest: memo(() => ({
      ...rest(),
      onfocus: chain('onfocus', () => link.focused(true)),
      onblur: chain('onblur', () => link.blurred()),
      ...(native && {
        onkeydown: chain('onkeydown', (event) => link.keydown(event)),
        oninput: chain('oninput', (event) => {
          link.changed(event)
          const input = event.currentTarget as HTMLInputElement
          // A rejected change must not stay in the element.
          if (options().value !== undefined) {
            void tick().then(() => {
              const expected = String(options().value)
              if (input.value !== expected) input.value = expected
            })
          }
        }),
      }),
    })),
    ref(element: HTMLElement | null) {
      if (native) field.validation.inputRef.current = element as HTMLInputElement | null
    },
    /** The hidden input's element, bound or released. */
    inputRef(node: HTMLElement | null) {
      const element = node as HTMLInputElement | null
      hiddenInput = element
      field.validation.inputRef.current = element
      const prop = inputRefProp()
      if (typeof prop === 'function') prop(element)
      else if (prop) prop.current = element
    },
  }
}
