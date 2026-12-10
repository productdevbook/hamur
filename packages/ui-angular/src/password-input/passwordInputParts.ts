import { ElementRef, inject } from '@angular/core'
import { passwordInputPrimitive } from '@hamur/ui-dom/password-input'
import { injectFieldContext } from '../internals/fieldContext'
import { useObservedAttribute } from '../internals/labelableHooks'
import { dropAuthoredAttributes } from '../internals/ownAttributes'
import { injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'

export function injectPasswordInputRoot(_owner: object): PartHooks {
  const field = injectFieldContext()
  return { options: () => ({ fieldDisabled: Boolean(field.disabled()) }) }
}

export function injectPasswordInputToggle(_owner: object): PartHooks {
  dropAuthoredAttributes('type', 'disabled', 'form')
  const labelledBy = useObservedAttribute(
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
    'aria-labelledby',
  )
  return { props: () => ({ 'aria-labelledby': labelledBy() ?? undefined }) }
}

export function injectPasswordInputInput(_owner: object): PartHooks {
  dropAuthoredAttributes('type', 'disabled')
  const root = injectRoot(passwordInputPrimitive)
  return { options: () => ({ root: instanceOf(root) }) }
}
