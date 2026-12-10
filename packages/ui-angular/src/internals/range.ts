import { ElementRef, computed, effect, inject, untracked } from '@angular/core'
import type { Signal, WritableSignal } from '@angular/core'
import type { Primitive } from '@hamur/ui-core/primitive/index'
import { RANGE_PRESENTATION_TEXT } from '@hamur/ui-core'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import { useEffectOn } from './effects'
import { createBaseUiId } from './ids'
import { injectRoot } from './primitive'
import { injectFormatLocale, markAdded } from './ssr'
import { appendNodes } from './dom'

/**
 * Appends the visually hidden `x` that forces NVDA to read the label of a Progress or a Meter
 * (https://github.com/mui/base-ui/issues/4184). Upstream renders it after the root's children;
 * call it from `ngAfterContentInit`, once the template's children exist.
 */
export function appendPresentationText(host: HTMLElement) {
  const span = host.ownerDocument.createElement('span')
  span.setAttribute('role', 'presentation')
  for (const [key, value] of Object.entries(visuallyHidden)) {
    if (value == null) {
      continue
    }
    const name = key.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`)
    span.style.setProperty(
      name,
      typeof value === 'number' && value !== 0 ? `${value}px` : String(value),
    )
  }
  span.textContent = RANGE_PRESENTATION_TEXT
  appendNodes(host, markAdded(span))
  return span
}

/**
 * The id of a range label: the `id` input, else a generated one. It is registered with the root
 * (which sets `aria-labelledby`) while the label exists. Call from an injection context.
 */
export function useRegisteredLabelId(
  getId: () => string | undefined,
  labelId: WritableSignal<string | undefined>,
): Signal<string> {
  const generated = createBaseUiId()
  const id = computed(() => getId() ?? generated)
  useEffectOn(
    () => [id()],
    () => {
      const registered = id()
      labelId.set(registered)
      return () => labelId.update((current) => (current === registered ? undefined : current))
    },
  )
  return id
}

/**
 * Writes the text a Progress or Meter value part shows into its element, server and browser:
 * `text` reads the root's options and the locale the part formats with (`en-US` until hydration).
 * Call from an injection context, after the root exists.
 */
export function injectRangeValueText<O extends { locale?: Intl.LocalesArgument | undefined }>(
  primitive: Primitive,
  text: (options: O, locale: Intl.LocalesArgument | undefined) => string | null | undefined,
) {
  const root = injectRoot(primitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const options = () => root.options!() as O
  const locale = injectFormatLocale(() => options().locale)
  effect(() => {
    const next = text(options(), locale()) ?? ''
    untracked(() => {
      if (host.textContent !== next) {
        host.textContent = next
      }
    })
  })
}
