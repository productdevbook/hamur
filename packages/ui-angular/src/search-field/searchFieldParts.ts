import { ApplicationRef, ElementRef, inject } from '@angular/core'
import { searchFieldInputPrimitive, searchFieldPrimitive } from '@hamur/ui-dom/search-field'
import { injectFieldContext } from '../internals/fieldContext'
import { useObservedAttribute } from '../internals/labelableHooks'
import { dropAuthoredAttributes } from '../internals/ownAttributes'
import { injectRoot, instanceOf, renderNow } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { injectTextControl } from '../internals/textControl'

interface Owner {
  [member: string]: any
}

/** `onSearch` is an input, not an output: whether the field has one decides what Enter does. */
export function injectSearchFieldRoot(owner: Owner): PartHooks {
  const field = injectFieldContext()
  return {
    options: () => ({ fieldDisabled: Boolean(field.disabled()), onSearch: owner.onSearch() }),
  }
}

export function injectSearchFieldClear(_owner: object): PartHooks {
  dropAuthoredAttributes('type', 'form')
  const labelledBy = useObservedAttribute(
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
    'aria-labelledby',
  )
  return { props: () => ({ 'aria-labelledby': labelledBy() ?? undefined }) }
}

export function injectSearchFieldInput(_owner: object): PartHooks {
  dropAuthoredAttributes('value', 'disabled', 'readonly')
  const root = injectRoot(searchFieldPrimitive)
  return {
    options: () => ({ root: instanceOf(root) }),
    ...injectTextControl(
      injectRoot(searchFieldInputPrimitive),
      (instance) =>
        (instance as unknown as { part(slot: string, props: object): never }).part('root', {}),
      () => ({}),
      renderNow(inject(ApplicationRef)),
    ),
  }
}
