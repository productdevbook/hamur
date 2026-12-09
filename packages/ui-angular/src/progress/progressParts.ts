import { computed, numberAttribute } from '@angular/core'
import {
  getProgressValues,
  getProgressValueChildren,
  progressPrimitive,
} from '@hamur/ui-core/progress'
import type { ProgressOptions } from '@hamur/ui-core/progress'
import type { PartHooks } from '../internals/primitive'
import { injectRangeValueText } from '../internals/range'
import { injectFormatLocale } from '../internals/ssr'

/** `value="30"` in a template is a string; `null` and `undefined` stay indeterminate. */
export const toValue = (value: number | string | null | undefined) =>
  value == null ? null : typeof value === 'string' ? Number(value) : value
export const toMin = (value: unknown) => numberAttribute(value, 0)
export const toMax = (value: unknown) => numberAttribute(value, 100)

/** A function the author gives, not an event; core keeps callbacks plainly, so `props` re-evaluates the root. */
export function injectProgressRoot(owner: {
  getAriaValueText(): ProgressOptions['getAriaValueText']
}): PartHooks {
  const given = () => ({ getAriaValueText: owner.getAriaValueText() })
  return { options: given, props: given }
}

export function injectProgressValue(owner: {
  children():
    | ((formattedValue: string | null, value: number | null) => string | null | undefined)
    | null
}): PartHooks {
  injectRangeValueText<ProgressOptions>(progressPrimitive, (options, locale) =>
    getProgressValueChildren(options, locale, owner.children()),
  )
  return {}
}

export const injectProgressFormatLocale = (owner: { locale(): Intl.LocalesArgument | undefined }) =>
  injectFormatLocale(owner.locale)

export const injectProgressValues = (owner: {
  value(): ProgressOptions['value'] | undefined
  min(): number
  max(): number
  format(): Intl.NumberFormatOptions | undefined
  formatLocale(): Intl.LocalesArgument | undefined
}) =>
  computed(() =>
    getProgressValues(
      owner.value(),
      owner.min(),
      owner.max(),
      owner.formatLocale(),
      owner.format(),
    ),
  )
