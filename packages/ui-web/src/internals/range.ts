import { RANGE_PRESENTATION_TEXT, getRangeLocale } from '@hamur/ui-core'
import type { PartHooks } from './primitive'

const HIDDEN =
  'clip-path: inset(50%); overflow: hidden; white-space: nowrap; border: 0px; padding: 0px; ' +
  'width: 1px; height: 1px; margin: 0px; position: fixed; top: -1px; left: 0px;'

const isPresentation = (node: Element | null) =>
  node?.getAttribute('role') === 'presentation' && node.textContent === RANGE_PRESENTATION_TEXT

/**
 * The visually hidden `x` after a Progress or Meter root's children, which makes NVDA read the
 * label (https://github.com/mui/base-ui/issues/4184). One a server template wrote is kept.
 */
export const rangeRoot: PartHooks = {
  bind(element) {
    if (isPresentation(element.lastElementChild)) return undefined
    const span = element.ownerDocument.createElement('span')
    span.setAttribute('role', 'presentation')
    span.setAttribute('style', HIDDEN)
    span.textContent = RANGE_PRESENTATION_TEXT
    element.append(span)
    return () => span.remove()
  },
}

/** A core helper of the value's text (`getProgressValueChildren`), given the root's options. */
type Text = (options: never, locale: Intl.LocalesArgument | undefined) => unknown

/**
 * A Progress or Meter value part's text: the formatted value, in the locale the part formats
 * with (`en-US` until the root has hydrated, as on the server).
 */
export const rangeValue = (text: Text): PartHooks => ({
  bind: (element, instance) =>
    instance.watch((tracker) => {
      const view = instance.view(tracker) as unknown as {
        state: { hydrated: boolean }
        options: { locale?: Intl.LocalesArgument | undefined }
      }
      const locale = getRangeLocale(view.options.locale, view.state.hydrated)
      const next = String(text(view.options as never, locale) ?? '')
      if (element.textContent !== next) element.textContent = next
    }),
})
