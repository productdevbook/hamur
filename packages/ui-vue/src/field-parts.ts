/**
 * What the Field, Fieldset and Form parts do with their Vue contexts: each root provides the
 * context its controls read (`provideFieldContext`, `provideFieldsetContext`, `provideFormContext`)
 * and gives the primitive the contexts it sits in; the Field's parts take the labelable scope
 * they sit in (the Field's or a Field.Item's), a key and an id as slot props.
 */
import { createTextVNode, h, inject, provide, useId, watchEffect } from 'vue'
import type { InjectionKey, PropType, VNode } from 'vue'
import type { FieldApi } from '@hamur/ui-dom/field'
import type { FormApi } from '@hamur/ui-core/form'
import {
  FieldItemKey,
  formOption,
  provideFieldContext,
  provideFieldsetContext,
  provideFormContext,
  provideLabelable,
  scopeOf,
  useFieldsetContext,
  useFormContext,
} from './internals'
import type { LabelableContext } from './internals'
import { handlersOf, useOption } from './primitive'
import type { PartLife, RootCapability } from './primitive'

type Actions = { current: unknown } | undefined
const actionsRef = {
  type: Object as PropType<{ current: unknown }>,
  default: undefined,
}

/** `actionsRef.current` follows `actions`. */
function exposeActions(props: Record<string, unknown>, actions: Record<string, unknown>) {
  watchEffect(() => {
    const ref = props.actionsRef as Actions
    if (ref) ref.current = actions
  })
}

/** The labelable scope the Field parts sit in (the Field's own or a Field.Item's), and its Item's `disabled`. */
interface FieldParts {
  scope: LabelableContext
  itemDisabled: boolean
}

const FieldPartsKey: InjectionKey<FieldParts> = Symbol('FieldParts')
const apiOf = (instance: Parameters<PartLife>[0]) => instance.api as FieldApi

export const fieldRoot: RootCapability<{ actionsRef?: Actions }> = {
  props: { actionsRef },
  before() {
    const labelable = provideLabelable()
    const form = useFormContext()
    const fieldset = useFieldsetContext()
    provide(FieldPartsKey, { scope: labelable, itemDisabled: false })
    return () => ({
      form: formOption(form),
      fieldsetDisabled: fieldset?.disabled.value,
      labelable: scopeOf(labelable),
    })
  },
  setup(instance, props, _attrs, expose) {
    const { validate } = apiOf(instance)
    provideFieldContext(instance)
    expose({ validate })
    exposeActions(props, { validate })
    return { attrs: (rest) => rest, after: () => [] }
  },
}

/** A Field part's key, its labelable scope and its Item's `disabled` as the primitive's slot props. */
function partProps(
  props: Record<string, unknown>,
  id?: (key: string, parts: FieldParts) => unknown,
) {
  const key = useId()
  const parts = inject(FieldPartsKey)!
  return new Proxy(props, {
    get: (target, name: string) =>
      name === 'partKey'
        ? key
        : name === 'scope'
          ? scopeOf(parts.scope)
          : name === 'itemDisabled'
            ? parts.itemDisabled
            : name === 'id' && id
              ? id(key, parts)
              : target[name],
  })
}

function formatError(error: string | string[] | null | undefined): VNode[] {
  if (Array.isArray(error) && error.length > 1) {
    return [
      h(
        'ul',
        error.map((message) => h('li', { key: message }, message)),
      ),
    ]
  }
  const message = Array.isArray(error) ? error[0] : error
  return message ? [createTextVNode(message)] : []
}

const generated = (props: Record<string, unknown>) => (key: string) => props.id ?? `base-ui-${key}`

export const fieldLives: Record<'label' | 'description' | 'error' | 'item', PartLife> = {
  label: (_instance, props) => ({
    props: partProps(
      props,
      (key, { scope }) => scope.labelId.value ?? props.id ?? `base-ui-${key}`,
    ),
  }),
  description: (_instance, props) => ({ props: partProps(props, generated(props)) }),
  error: (instance, props) => {
    const shown = partProps(props, generated(props))
    return {
      props: shown,
      children: (slot) => (state) =>
        slot?.(state) ??
        formatError(apiOf(instance).errorMessage(shown.partKey as string, props.match as never)),
    }
  },
  item: (instance, props) => {
    const labelable = provideLabelable()
    const rootDisabled = useOption(instance, apiOf(instance).isDisabled)
    const disabled = () => rootDisabled.value || Boolean(props.disabled)
    provide(FieldItemKey, { disabled })
    provide(FieldPartsKey, {
      scope: labelable,
      get itemDisabled() {
        return disabled()
      },
    })
    const key = useId()
    return {
      props: new Proxy(props, { get: (t, name: string) => (name === 'partKey' ? key : t[name]) }),
    }
  },
}

export const fieldsetRoot: RootCapability = {
  props: {},
  before() {
    const parent = useFieldsetContext()
    return () => ({ parentDisabled: Boolean(parent?.disabled.value) })
  },
  setup(instance) {
    provideFieldsetContext(instance)
    return { attrs: (rest) => rest, after: () => [] }
  },
}

export const formRoot: RootCapability<{ actionsRef?: Actions }> = {
  props: { actionsRef },
  setup(instance, props, _attrs, expose) {
    const api = instance.api as FormApi
    provideFormContext(instance)
    expose({
      validate: api.validate,
      element: api.context(instance.state, instance.options).elementRef,
    })
    exposeActions(props, { validate: api.validate })
    return {
      attrs(rest) {
        const submit = handlersOf(rest, 'submit')
        const attrs: Record<string, unknown> = { noValidate: true, ...rest }
        for (const name of Object.keys(attrs)) {
          if (name.toLowerCase() === 'onsubmit') delete attrs[name]
        }
        return {
          ...attrs,
          onSubmit: (event: Event) =>
            api.submit(event, () => {
              for (const handler of submit) handler(event)
            }),
        }
      },
      after: () => [],
    }
  },
}
