import { ElementRef, afterNextRender, effect, inject, untracked } from '@angular/core'
import { checkboxGroupPrimitive, isCheckboxGroupDisabled } from '@hamur/ui-core/checkbox-group'
import { warnOnButtonMismatch } from '@hamur/ui-dom'
import { checkboxPrimitive } from '@hamur/ui-dom/checkbox'
import type { CheckboxApi } from '@hamur/ui-dom/checkbox'
import { FieldItem } from '../field/parts'
import { injectOptimistic } from '../internals/optimistic'
import { derived, injectRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'

interface Owner {
  [member: string]: any
  id(): string | undefined
  disabled(): boolean
  nativeButton(): boolean
}

/**
 * Angular's `checkboxControl` capability (rule 6): the enclosing CheckboxGroup and Field.Item reach
 * the instance through `setParent`. The root's `disabled` includes theirs, as the Field link reads it.
 */
export function injectCheckboxRoot(owner: Owner): PartHooks {
  const root = injectRoot(checkboxPrimitive)
  const group = inject(tokenOf(checkboxGroupPrimitive), { optional: true })
  const item = inject(FieldItem, { optional: true })
  const optimistic = injectOptimistic(root, owner, 'checked')
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const groupDisabled =
    group &&
    derived(group, (instance, tracker) => {
      const { state, options } = instance.view(tracker)
      return isCheckboxGroupDisabled(state as never, options as never)
    })
  afterNextRender(() => {
    if (process.env.NODE_ENV !== 'production') {
      warnOnButtonMismatch(host, untracked(owner.nativeButton))
    }
  })
  // The first effect of the root, so every later one sees the group.
  effect(() => {
    const disabled = Boolean(item?.isDisabled())
    untracked(() =>
      (instanceOf(root).api as CheckboxApi).setParent(
        group ? instanceOf(group) : undefined,
        disabled,
      ),
    )
  })
  return {
    root,
    options: () => ({
      ...optimistic(),
      id: owner.id() || undefined,
      disabled: owner.disabled() || Boolean(item?.isDisabled()) || Boolean(groupDisabled?.().value),
    }),
  }
}
