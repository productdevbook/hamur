import { platform } from '@hamur/ui-utils/platform'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'

const voiceOver = () => platform.screenReader.voiceOver && platform.engine.webkit

/**
 * Creates the element that catches Tab and hands focus to the right place (a visually hidden
 * `span`). The caller inserts it next to the popup and removes it when it is no longer needed.
 * `type` is the `data-type` upstream writes on the guards of the portal (`outside`) and the focus
 * manager (`inside`); the other guards (the triggers', the viewports') have none (`null`).
 */
export function createFocusGuard(
  doc: Document,
  type: 'inside' | 'outside' | null,
  onFocus: (event: FocusEvent) => void,
) {
  const guard = doc.createElement('span')
  for (const [key, value] of Object.entries(visuallyHidden)) {
    if (value == null) {
      continue
    }
    const name = key.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`)
    guard.style.setProperty(
      name,
      typeof value === 'number' && value !== 0 ? `${value}px` : String(value),
    )
  }
  if (!voiceOver()) {
    guard.setAttribute('aria-hidden', 'true')
  } else {
    guard.setAttribute('role', 'button')
  }
  guard.setAttribute('tabindex', '0')
  if (type != null) {
    guard.setAttribute('data-type', type)
  }
  guard.setAttribute('data-base-ui-focus-guard', '')
  // React's `onFocus` is `focusin`, which runs after the portal's capture `focusin` listener that
  // re-enables tabbing inside the portal.
  guard.addEventListener('focusin', onFocus)
  return guard
}
