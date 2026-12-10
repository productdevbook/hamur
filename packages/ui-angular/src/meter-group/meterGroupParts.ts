import { ElementRef, computed, effect, inject, numberAttribute, untracked } from '@angular/core'
import type { MeterGroupGetAriaValueText } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  getMeterGroupItemValueChildren,
  getMeterGroupValueChildren,
  meterGroupItemPrimitive,
  meterGroupPrimitive,
} from '@hamur/ui-dom/meter-group'
import { meterPrimitive } from '@hamur/ui-core/meter'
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

type Children = ((formattedValue: string, value: number) => string | null | undefined) | null

export const toMax = (value: unknown) => numberAttribute(value, 100)
export const toIndex = (value: unknown) => numberAttribute(value, Number.NaN)

/** A function the author gives, not an event; core keeps callbacks plainly, so `props` re-evaluates the root. */
export function injectMeterGroupRoot(owner: {
  getAriaValueText(): MeterGroupGetAriaValueText | undefined
}): PartHooks {
  const given = () => ({ getAriaValueText: owner.getAriaValueText() })
  return { options: given, props: given }
}

export const injectMeterGroupFormatLocale = (owner: {
  locale(): Intl.LocalesArgument | undefined
}) => injectFormatLocale(owner.locale)

export function injectMeterGroupValue(owner: { children(): Children }): PartHooks {
  injectRangeValueText<{ locale?: Intl.LocalesArgument }>(meterGroupPrimitive, (options, locale) =>
    getMeterGroupValueChildren(options, locale, owner.children()),
  )
  return {}
}

/** Meter's own Label and Value inside an Item read a Meter root of the Item's entry. */
export const provideItemMeter = providePrimitive(meterPrimitive)

/** The Item is an instance of its own, linked to the group's. */
export function injectMeterGroupItem(owner: { index(): number }): PartHooks {
  const group = injectRoot(meterGroupPrimitive)
  const root = injectRoot(meterPrimitive)
  injectPart(meterPrimitive, null, owner, {
    root,
    options: () => {
      const { value, max, format, locale } = group.options!() as Record<string, any>
      return { value: value[owner.index()] ?? Number.NaN, min: 0, max, format, locale }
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

export function injectMeterGroupItemValue(owner: { children(): Children }): PartHooks {
  const root = injectRoot(meterGroupItemPrimitive)
  const group = injectRoot(meterGroupPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const locale = injectFormatLocale(() => group.options!()['locale'] as Intl.LocalesArgument)
  const text = derived(root, (instance, tracker) =>
    getMeterGroupItemValueChildren(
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
