import { afterRenderEffect, computed, effect } from '@angular/core'
import type { Signal } from '@angular/core'
import type { ChangeEventDetails, CheckboxGroupParentApi } from '@hamur/ui-core'
import { checkboxGroupPrimitive } from '@hamur/ui-core/checkbox-group'
import type { CheckboxGroupApi } from '@hamur/ui-core/checkbox-group'
import { CheckboxGroupFieldLink, checkboxGroupParentApi } from '@hamur/ui-dom/checkbox-group'
import { injectFieldContext } from '../internals/fieldContext'
import { injectFormContext } from '../internals/formContext'
import { injectLabelable } from '../internals/labelable'
import type { Labelable } from '../internals/labelable'
import { injectOptimistic } from '../internals/optimistic'
import { derived, injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { plain } from '../internals/primitiveForm'

/** The group is its Field's control: the link registers it once Angular rendered its value. */
export function injectCheckboxGroup(owner: {
  id(): string | undefined
  [member: string]: any
}): PartHooks {
  const root = injectRoot(checkboxGroupPrimitive)
  const own = plain(injectFieldContext())
  // A name a control registered would keep the group registered after the Field's own is removed.
  const field = new Proxy(own, { get: (_, key) => own[key === 'name' ? 'nameProp' : key] })
  const form = injectFormContext()
  const labelable = injectLabelable()
  const scope = labelable.provided ? plain(labelable) : { ...plain(labelable) }
  const value = derived(root, (instance, tracker) => instance.view(tracker).state.value)
  const input = computed(() => ({
    id: owner.id() ?? root.id,
    field,
    form,
    labelable: scope,
    scope: scope.registerControlId,
  }))
  const link = () => new CheckboxGroupFieldLink(instanceOf(root))
  let linked: CheckboxGroupFieldLink | undefined
  effect(() => {
    const next = input()
    ;(linked ??= link()).write(next)
  })
  afterRenderEffect(() => {
    const next = input()
    void value()
    ;(linked ??= link()).sync(next)
  })
  return { ownField: true, options: injectOptimistic(root, owner, 'value') }
}

/** What a checkbox group shares, as the hand-written group's public `context` member gave it. */
export interface CheckboxGroupContextValue {
  allValues: Signal<string[] | undefined>
  value: Signal<string[]>
  setValue(value: string[], details: ChangeEventDetails): void
  /** The parent checkbox's registry, delegated to the group's instance. */
  parent: Signal<CheckboxGroupParentApi>
  /** What `parent` holds. */
  getController(): CheckboxGroupParentApi
  disabled: Signal<boolean>
  validation: ReturnType<typeof injectFieldContext>['validation']
  labelable: Labelable
}

export function injectCheckboxGroupContext(owner: Record<string, any>): CheckboxGroupContextValue {
  const root = injectRoot(checkboxGroupPrimitive)
  const field = injectFieldContext()
  const labelable = injectLabelable()
  const value = derived(root, (instance, tracker) => instance.view(tracker).state.value)
  const current = computed(() => value().value)
  const api = () => instanceOf(root).api as unknown as CheckboxGroupApi
  const setValue = (next: string[], details: ChangeEventDetails) =>
    api().setValue(next, details as never)
  const parent = computed(() => checkboxGroupParentApi(instanceOf(root)))
  return {
    allValues: owner.allValues,
    value: current,
    setValue,
    parent,
    getController: () => parent(),
    disabled: computed(() => owner.state().disabled),
    validation: field.validation,
    labelable,
  }
}
