import { DestroyRef, effect, inject, untracked } from '@angular/core'
import { platform } from '@hamur/ui-utils/platform'
import { Timeout } from '@hamur/ui-dom/popups/timeout'

// Word Joiner is invisible and zero-width, so it forces a text mutation without shifting layout.
const LIVE_REGION_MARKER = '⁠'
// Safari VoiceOver needed roughly 200ms to reliably notice the initial polite live-region change.
export const INITIAL_LIVE_REGION_TEXT_MUTATION_RESET_DELAY = 200

function findLastTextNode(root: HTMLElement): Text | null {
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let lastTextNode: Text | null = null

  while (walker.nextNode()) {
    const textNode = walker.currentNode as Text
    if (textNode.nodeValue !== '') {
      lastTextNode = textNode
    }
  }

  return lastTextNode
}

/**
 * Marks the text of a live region once when it appears (upstream's
 * `useInitialLiveRegionTextMutation`), so screen readers announce it. `present` says whether the
 * region currently has text to announce; the marker runs again each time it becomes true.
 */
export function useInitialLiveRegionTextMutation(
  host: HTMLElement,
  present: () => boolean = () => true,
) {
  const timeout = new Timeout()
  let cleanup: (() => void) | undefined

  effect(() => {
    const isPresent = present()
    untracked(() => {
      cleanup?.()
      cleanup = undefined
      if (!isPresent || platform.os.ios) {
        return
      }
      const textNode = findLastTextNode(host)
      if (textNode == null) {
        return
      }
      const originalValue = textNode.data
      const markedValue = `${originalValue}${LIVE_REGION_MARKER}`
      textNode.nodeValue = markedValue

      timeout.start(INITIAL_LIVE_REGION_TEXT_MUTATION_RESET_DELAY, () => {
        if (textNode.nodeValue === markedValue) {
          textNode.nodeValue = originalValue
        }
      })

      cleanup = () => {
        timeout.clear()
        if (textNode.nodeValue === markedValue) {
          textNode.nodeValue = originalValue
        }
      }
    })
  })

  inject(DestroyRef).onDestroy(() => {
    cleanup?.()
    timeout.clear()
  })
}
