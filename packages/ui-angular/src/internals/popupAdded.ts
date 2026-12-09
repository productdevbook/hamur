import { DestroyRef, ElementRef, effect, inject, untracked } from '@angular/core'
import { ATTRIBUTE_NAMES } from '@hamur/ui-core'
import { applyProps, createAppliedProps, removeListeners } from './applyProps'
import type { PartHooks } from './primitive'

type Props = Record<string, unknown>

const isHandler = (name: string) => /^on[A-Z]/.test(name)

/** The attributes of a props bag as the part's `attr` answers them: an entry that is `null` or `undefined` is none. */
function attributesOf(props: Props): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(props)) {
    if (isHandler(key) || value == null) continue
    const name = ATTRIBUTE_NAMES[key] ?? key
    if (typeof value !== 'boolean' || /^(aria-|data-)/.test(name)) out[name] = String(value)
    else if (value) out[name] = ''
  }
  return out
}

/**
 * The hooks of a directive that extends a generated popup part (`partHooks()`), with the props its
 * element takes beside the part's own: attributes, which `part.attr` answers for the ones the host
 * binds, and `on*` handlers. An entry that is `undefined` leaves what the element has. Call from a
 * constructor.
 */
export function withAdded(hooks: PartHooks, added: () => Props): PartHooks {
  const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const applied = createAppliedProps()
  effect(() => {
    const props = Object.fromEntries(Object.entries(added()).filter(([, value]) => value != null))
    untracked(() => applyProps(element, props, applied))
  })
  inject(DestroyRef).onDestroy(() => removeListeners(element, applied))
  return { ...hooks, attrs: (own) => ({ ...hooks.attrs?.(own), ...attributesOf(added()) }) }
}
