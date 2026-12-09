import { getContext, setContext, tick } from 'svelte'
import type { FieldApi } from '@hamur/ui-dom/field'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  formOption,
  provideFieldContext,
  provideLabelable,
  scopeOf,
  useFieldContext,
  useFormContext,
  useFieldsetContext,
  useIdScope,
} from '../internals/internals.svelte'
import type { LabelableContext } from '../internals/internals.svelte'
import { useInstance, useSelect } from '../internals/primitive.svelte'
import { provideFieldItem } from './context'

type Props = Record<string | symbol, any>

/** The labelable scope the Field parts sit in (the Field's own or a Field.Item's), and its Item's `disabled`. */
interface FieldParts {
  readonly scope: LabelableContext
  readonly itemDisabled: boolean
}

const PartsKey = Symbol('FieldParts')
const ErrorKey = Symbol('FieldError')
const partsOf = () => getContext<FieldParts>(PartsKey)
const apiOf = (instance: AnyInstance) => instance.api as FieldApi

/**
 * Whether a `Field.Root` is above (call it while the component initializes). Unstable: lets a
 * styled part that Base UI's field requires render without one (the `ui` registry's
 * `FieldDescription`).
 */
export const unstable_useHasFieldRoot = (): boolean => useFieldContext().provided

/** The root's options the Field gets from its contexts, and the scope its parts sit in. */
export function useFieldOptions(uid: string) {
  useIdScope(uid)
  const labelable = provideLabelable()
  const form = useFormContext()
  const fieldset = useFieldsetContext()
  setContext(PartsKey, { scope: labelable, itemDisabled: false })
  return () => ({
    form: formOption(form),
    fieldsetDisabled: fieldset?.disabled,
    labelable: scopeOf(labelable),
  })
}

/** The Field context for the controls, and `actionsRef`. */
export function useFieldRoot(
  instance: AnyInstance,
  _uid: string,
  _options: () => Props,
  restProps: () => Props,
) {
  provideFieldContext(instance)
  const api = apiOf(instance)
  const { validate } = api
  // The root publishes its name after its descendants reacted to it, as React's child effects do.
  const attachRoot = api.attachRoot
  api.attachRoot = (part) =>
    attachRoot(
      Object.create(part, {
        watchProps: {
          value: (listener: () => void) => part.watchProps?.(() => void tick().then(listener)),
        },
      }),
    )
  $effect(() => {
    const ref = restProps().actionsRef
    if (ref) ref.current = { validate }
  })
  return () => {
    const { actionsRef: _, ...rest } = restProps()
    return rest
  }
}

/** A part's key, its labelable scope and its Item's `disabled`, and the id it gets by default. */
function usePartScope(
  slotProps: () => Props,
  restProps: () => Props,
  uid: string,
  id: (props: Props, scope: LabelableContext) => string | undefined = (props) =>
    props.id ?? `base-ui-${uid}`,
) {
  const parts = partsOf()
  return {
    slot: () => {
      const props = slotProps()
      return {
        ...props,
        key: uid,
        scope: scopeOf(parts.scope),
        itemDisabled: parts.itemDisabled,
        id: id(props, parts.scope),
      }
    },
    rest: restProps,
  }
}

export const useFieldLabel = (slotProps: () => Props, restProps: () => Props, uid: string) =>
  usePartScope(
    slotProps,
    restProps,
    uid,
    (props, scope) => scope.labelId ?? props.id ?? `base-ui-${uid}`,
  )

export const useFieldDescription = (slotProps: () => Props, restProps: () => Props, uid: string) =>
  usePartScope(slotProps, restProps, uid)

/** The Error shows the message of its `match`, kept through its exit. */
export function useFieldError(slotProps: () => Props, restProps: () => Props, uid: string) {
  const instance = useInstance('field')!
  const api = apiOf(instance)
  setContext(
    ErrorKey,
    // The message reads the validity, the name, the disabled state and the Form's errors.
    useSelect(instance, (state, options) => {
      void [state.validityData, state.registeredName, options.name, options.disabled, options.form]
      void options.fieldsetDisabled
      return api.errorMessage(uid, slotProps().match)
    }),
  )
  return usePartScope(slotProps, restProps, uid)
}

export const useFieldErrorMessage = () =>
  getContext<{ readonly value: string | string[] | null | undefined }>(ErrorKey)

/** An Item has its own labelable scope, and its `disabled` reaches its label, description and controls. */
export function useFieldItemPart(slotProps: () => Props, restProps: () => Props, uid: string) {
  useIdScope(uid)
  const instance = useInstance('field')!
  const labelable = provideLabelable()
  const root = useSelect(instance, apiOf(instance).isDisabled)
  const disabled = () => root.value || Boolean(slotProps().disabled)
  provideFieldItem({
    get disabled() {
      return disabled()
    },
  })
  setContext(PartsKey, {
    scope: labelable,
    get itemDisabled() {
      return disabled()
    },
  })
  return { slot: () => ({ ...slotProps(), key: uid }), rest: restProps }
}
