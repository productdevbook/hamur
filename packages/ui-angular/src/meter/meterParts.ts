import { computed, numberAttribute } from '@angular/core'
import { getMeterValues, getMeterValueChildren, meterPrimitive } from '@hamur/ui-core/meter'
import type { MeterOptions } from '@hamur/ui-core/meter'
import type { PartHooks } from '../internals/primitive'
import { injectRangeValueText } from '../internals/range'
import { injectFormatLocale } from '../internals/ssr'

export const toValue = (value: unknown) => numberAttribute(value, Number.NaN)
export const toMin = (value: unknown) => numberAttribute(value, 0)
export const toMax = (value: unknown) => numberAttribute(value, 100)

/** A function the author gives, not an event; core keeps callbacks plainly, so `props` re-evaluates the root. */
export function injectMeterRoot(owner: {
  getAriaValueText(): MeterOptions['getAriaValueText']
}): PartHooks {
  const given = () => ({ getAriaValueText: owner.getAriaValueText() })
  return { options: given, props: given }
}

export function injectMeterValue(owner: {
  children(): ((formattedValue: string, value: number) => string | null | undefined) | null
}): PartHooks {
  injectRangeValueText<MeterOptions>(meterPrimitive, (options, locale) =>
    getMeterValueChildren(options, locale, owner.children()),
  )
  return {}
}

export const injectMeterFormatLocale = (owner: { locale(): Intl.LocalesArgument | undefined }) =>
  injectFormatLocale(owner.locale)

export const injectMeterValues = (owner: {
  value(): number
  min(): number
  max(): number
  format(): Intl.NumberFormatOptions | undefined
  formatLocale(): Intl.LocalesArgument | undefined
}) =>
  computed(() =>
    getMeterValues(owner.value(), owner.min(), owner.max(), owner.formatLocale(), owner.format()),
  )
