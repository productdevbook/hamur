import { ApplicationRef, inject, untracked } from '@angular/core'
import type { Provider } from '@angular/core'
import { otpFieldPrimitive } from '@hamur/ui-dom/otp-field'
import { COMPOSITE_LIST, createCompositeList, useCompositeListItem } from '../internals/composite'
import { injectDirection } from '../internals/direction'
import { createBaseUiId } from '../internals/ids'
import { injectRoot as injectPrimitiveRoot, renderNow } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { injectSsrState } from '../internals/ssr'
import { injectTextControl } from '../internals/textControl'
import { ElementRef } from '@angular/core'
import { OTPFieldRoot } from './parts'

const injectRoot = (primitive: typeof otpFieldPrimitive) => {
  try {
    return injectPrimitiveRoot(primitive)
  } catch {
    throw new Error(
      'Base UI: OTPFieldRootContext is missing. OTPField parts must be placed within <OTPField.Root>.',
    )
  }
}

export const toLength = (value: unknown) => Number(value)

/** The inputs reach their index through the root's composite list. */
export const provideOtpList: Provider = {
  provide: COMPOSITE_LIST,
  useFactory: () => inject(OTPFieldRoot).list.context,
}

export const injectOtpList = () => createCompositeList({ getElementsRef: () => ({ current: [] }) })

interface Owner {
  [member: string]: any
}

/** The primitive's `renderer` option: what the framework gives it (direction, id, the root's name). */
export function injectOtpFieldRoot(owner: Owner): PartHooks {
  const direction = injectDirection()
  const id = createBaseUiId()
  const flush = renderNow(inject(ApplicationRef))
  const hydrating = untracked(injectSsrState().hydrating)
  const root = injectRoot(otpFieldPrimitive)
  return {
    root,
    options: () => ({
      normalizeValue: owner.normalizeValue(),
      // Rendered first: the form's submit reads the value the Field registered.
      onValueComplete: (value: string, details: unknown) => {
        flush()
        root.syncField?.()
        owner.valueComplete.emit({ value, details })
      },
      renderer: {
        flushSync(update: () => void) {
          update()
          flush()
        },
        hydrating,
        direction: direction(),
        id,
        labelledBy: owner.ariaLabelledBy(),
      },
    }),
  }
}

/** A slot: its key is its index in the list, and it is a text control. */
export function injectOtpFieldInput(_owner: object): PartHooks {
  const root = injectRoot(otpFieldPrimitive)
  const index = useCompositeListItem(
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
    () => ({}),
    true,
  )
  const props = () => ({ key: index() })
  return {
    ...injectTextControl(
      root,
      (instance) =>
        (instance as unknown as { part(slot: string, props: object): never }).part('slot', props()),
      props,
      renderNow(inject(ApplicationRef)),
    ),
    props,
  }
}
