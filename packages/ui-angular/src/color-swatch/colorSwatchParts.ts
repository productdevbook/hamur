import { ElementRef, inject } from '@angular/core'
import { injectColorPickerRootContext } from '../internals/colorPickerContext'
import { useObservedAttribute } from '../internals/labelableHooks'
import type { PartHooks } from '../internals/primitive'
import { injectFormatLocale } from '../internals/ssr'

type Owner = {
  locale(): Intl.LocalesArgument | undefined
  getColorName(): unknown
}

/** Inside `ColorPicker.Root` the picker's model is the swatch's color, named with its labels. A name the template gives is the part's `aria-label` or `aria-labelledby`. */
export function injectColorSwatchRoot(owner: Owner): PartHooks {
  const picker = injectColorPickerRootContext(true)
  const formatLocale = injectFormatLocale(() => owner.locale())
  const labelledBy = useObservedAttribute(
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
    'aria-labelledby',
  )
  return {
    options: () => ({
      picker: picker?.model(),
      formatLocale: formatLocale(),
      getColorName: owner.getColorName(),
    }),
    props: (authored) => ({
      'aria-label': authored?.['aria-label'],
      'aria-labelledby': labelledBy() ?? undefined,
    }),
  }
}
