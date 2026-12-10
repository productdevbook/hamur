import { ElementRef, inject, numberAttribute } from '@angular/core'
import { useObservedAttribute } from '../internals/labelableHooks'
import type { PartHooks } from '../internals/primitive'
import { injectFormatLocale } from '../internals/ssr'

interface Owner {
  [member: string]: any
}

export const toOptionalNumber = (value: unknown) =>
  value == null || value === '' ? undefined : numberAttribute(value)

/** The numbers of the name format in en-US while hydrating when no locale is given. */
export function injectRatingDisplayRoot(owner: Owner): PartHooks {
  const formatLocale = injectFormatLocale(() => owner.locale())
  const labelledBy = useObservedAttribute(
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
    'aria-labelledby',
  )
  return {
    options: () => ({ locale: formatLocale() }),
    props: () => ({ 'aria-labelledby': labelledBy() ?? undefined }),
  }
}
