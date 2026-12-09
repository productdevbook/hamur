import { ElementRef, computed, effect, inject, numberAttribute, untracked } from '@angular/core'
import type { ProgressGroupGetAriaValueText } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  getProgressGroupItemValueChildren,
  getProgressGroupValueChildren,
  progressGroupItemPrimitive,
  progressGroupPrimitive,
} from '@hamur/ui-dom/progress-group'
import { progressPrimitive } from '@hamur/ui-core/progress'
import {
  derived,
  evaluation,
  injectPart,
  injectRoot,
  instanceOf,
  providePrimitive,
} from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { injectRangeValueText } from '../internals/range'
import { injectFormatLocale } from '../internals/ssr'

type Children =
  | ((formattedValue: string | null, value: number | null) => string | null | undefined)
  | null

/** `null` and `undefined` stay indeterminate. */
export const toValue = (value: readonly number[] | null | undefined) => value ?? null
export const toMax = (value: unknown) => numberAttribute(value, 100)
export const toIndex = (value: unknown) => numberAttribute(value, Number.NaN)

/** A function the author gives, not an event; core keeps callbacks plainly, so `props` re-evaluates the root. */
export function injectProgressGroupRoot(owner: {
  getAriaValueText(): ProgressGroupGetAriaValueText | undefined
}): PartHooks {
  const given = () => ({ getAriaValueText: owner.getAriaValueText() })
  return { options: given, props: given }
}

export const injectProgressGroupFormatLocale = (owner: {
  locale(): Intl.LocalesArgument | undefined
}) => injectFormatLocale(owner.locale)

export function injectProgressGroupValue(owner: { children(): Children }): PartHooks {
  injectRangeValueText<{ locale?: Intl.LocalesArgument }>(
    progressGroupPrimitive,
    (options, locale) => getProgressGroupValueChildren(options, locale, owner.children()),
  )
  return {}
}

/** Progress's own Label and Value inside an Item read a Progress root of the Item's entry. */
export const provideItemProgress = providePrimitive(progressPrimitive)

/** The Item is an instance of its own, linked to the group's. */
export function injectProgressGroupItem(owner: { index(): number }): PartHooks {
  const group = injectRoot(progressGroupPrimitive)
  const root = injectRoot(progressPrimitive)
  injectPart(progressPrimitive, null, owner, {
    root,
    options: () => {
      const { value, max, format, locale } = group.options!() as Record<string, any>
      return { value: value?.[owner.index()] ?? null, min: 0, max, format, locale }
    },
  })
  const named = evaluation(
    root,
    'root',
    computed(() => ({})),
  ).attrs
  return {
    options: () => ({ root: instanceOf(group) }),
    attrs: () => {
      const id = named()['aria-labelledby']
      return id ? { 'aria-labelledby': id } : {}
    },
  }
}

export function injectProgressGroupItemValue(owner: { children(): Children }): PartHooks {
  const root = injectRoot(progressGroupItemPrimitive)
  const group = injectRoot(progressGroupPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const locale = injectFormatLocale(() => group.options!()['locale'] as Intl.LocalesArgument)
  const text = derived(root, (instance, tracker) =>
    getProgressGroupItemValueChildren(
      instance.view(tracker) as unknown as AnyInstance,
      locale(),
      owner.children(),
    ),
  )
  effect(() => {
    const next = (text().value as string | null | undefined) ?? ''
    untracked(() => {
      if (host.textContent !== next) host.textContent = next
    })
  })
  return {}
}
