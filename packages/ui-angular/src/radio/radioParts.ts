import { ElementRef, booleanAttribute, effect, inject, untracked } from '@angular/core'
import type { Primitive } from '@hamur/ui-core/primitive/index'
import { NO_RADIO_PARENT, radioPrimitive } from '@hamur/ui-dom/radio'
import type { RadioApi } from '@hamur/ui-dom/radio'
import { isRadioGroupDisabled, radioGroupPrimitive } from '@hamur/ui-dom/radio-group'
import { FieldItem } from '../field/parts'
import { useDisabledGuard } from '../internals/disabledGuard'
import { injectFieldContext } from '../internals/fieldContext'
import { derived, injectRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'

export const toBoolean = (value: unknown) => booleanAttribute(value)

/**
 * Angular's `radioParent` capability (rule 6): the enclosing RadioGroup's instance is linked
 * (`setGroup`), whose value and roving focus the radio reads, and Field and Field.Item reach the
 * instance through `setParent`, the first effect of the root, so the server markup has them.
 */
export function injectRadioRoot(
  owner: { value(): unknown; disabled(): boolean },
  own: Primitive = radioPrimitive,
  groups: Primitive = radioGroupPrimitive,
): PartHooks {
  const root = injectRoot(own)
  const group = inject(tokenOf(groups), { optional: true }) as Root | null
  const field = injectFieldContext()
  const fieldItem = inject(FieldItem, { optional: true })
  const seen = group && derived(group, (instance, tracker) => instance.view(tracker))
  const groupDisabled = () => {
    const view = seen?.().value
    return Boolean(view && isRadioGroupDisabled(view.state as never, view.options as never))
  }
  const link = (itemDisabled: boolean) =>
    untracked(() => {
      const api = instanceOf(root).api as RadioApi
      api.setGroup(group ? instanceOf(group) : undefined)
      api.setParent({
        ...NO_RADIO_PARENT,
        itemDisabled,
        setFieldTouched: (touched) => field.setTouched(touched),
      })
    })
  // The hidden input is a part of its own and evaluates before the root's `props`.
  effect(() => link(Boolean(fieldItem?.isDisabled())))
  // A disabled radio of a group stays on the roving focus: its keys reach the group.
  if (group) {
    useDisabledGuard(
      inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
      () =>
        owner.disabled() ||
        groupDisabled() ||
        Boolean(fieldItem?.isDisabled()) ||
        Boolean(field.disabled()),
      () => false,
      { passKeys: true },
    )
  }
  return {
    root,
    props() {
      link(Boolean(fieldItem?.isDisabled()))
      return {}
    },
    // The Field link reads `disabled` from the options: the group's and the Item's are in it.
    options: () => ({
      disabled: owner.disabled() || groupDisabled() || Boolean(fieldItem?.isDisabled()),
    }),
  }
}
