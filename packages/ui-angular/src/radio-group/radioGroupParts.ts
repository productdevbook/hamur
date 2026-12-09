import { afterRenderEffect, computed, effect, inject, untracked } from '@angular/core'
import type { Signal } from '@angular/core'
import type { ChangeEventDetails, REASONS } from '@hamur/ui-core'
import type { Primitive } from '@hamur/ui-core/primitive/index'
import { RadioGroupFieldLink, radioGroupPrimitive } from '@hamur/ui-dom/radio-group'
import type { RadioGroupApi } from '@hamur/ui-dom/radio-group'
import { FieldsetRoot } from '../fieldset/parts'
import { injectDirection } from '../internals/direction'
import { injectFieldContext } from '../internals/fieldContext'
import { injectFormContext } from '../internals/formContext'
import { injectLabelable } from '../internals/labelable'
import { injectOptimistic } from '../internals/optimistic'
import { derived, injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { plain } from '../internals/primitiveForm'

type NoneDetails = ChangeEventDetails<typeof REASONS.none>
type GroupApi = RadioGroupApi & { setRtl(rtl: boolean): void }

type Owner = { id(): string | undefined; [member: string]: any }

/** The group is its Field's control: the link registers it once Angular rendered its value. */
export function injectRadioGroup(owner: Owner, group: Primitive = radioGroupPrimitive): PartHooks {
  const root = injectRoot(group)
  const own = plain(injectFieldContext())
  // A name a control registered would keep the group registered after the Field's own is removed.
  const field = new Proxy(own, { get: (_, key) => own[key === 'name' ? 'nameProp' : key] })
  const form = injectFormContext()
  const labelable = injectLabelable()
  const fieldset = inject(FieldsetRoot, { optional: true })
  const direction = injectDirection()
  const scope = labelable.provided ? plain(labelable) : { ...plain(labelable) }
  const value = derived(root, (instance, tracker) => instance.view(tracker).state.value)
  const input = computed(() => ({
    id: owner.id() ?? root.id,
    field,
    form,
    labelable: scope,
    scope: undefined,
    legendId: fieldset?.legendId(),
  }))
  let linked: RadioGroupFieldLink | undefined
  const link = () => (linked ??= new RadioGroupFieldLink(instanceOf(root)))
  effect(() => link().write(input()))
  afterRenderEffect(() => {
    const next = input()
    void value()
    link().sync(next)
  })
  return {
    root,
    ownField: true,
    late: true,
    options: injectOptimistic(root, owner, 'value'),
    props() {
      const rtl = direction() === 'rtl'
      untracked(() => (instanceOf(root).api as GroupApi).setRtl(rtl))
      return {}
    },
  }
}

/** What a radio group shares, as the hand-written group's public `context` member gave it. */
export interface RadioGroupContextValue {
  checkedValue: Signal<any>
  /** Reports the new value and commits it unless the change is canceled. */
  setCheckedValue(value: any, details: NoneDetails): void
}

export function injectRadioGroupContext(): RadioGroupContextValue {
  const root = injectRoot(radioGroupPrimitive)
  const value = derived(root, (instance, tracker) => instance.view(tracker).state.value)
  return {
    checkedValue: computed(() => value().value),
    setCheckedValue: (next, details) => (instanceOf(root).api as GroupApi).setValue(next, details),
  }
}
