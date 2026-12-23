import {
  getTruncatedTextPopupText,
  getTruncatedTextRuns,
  truncatedTextPrimitive,
  truncatedTextTags,
  writeTruncatedTextRuns,
} from '@hamur/ui-dom/truncated-text'
import type { TruncatedTextOptions, TruncatedTextView } from '@hamur/ui-dom/truncated-text'
import { changeEvents } from '../internals/events'
import { definePopup } from '../internals/popup'
import type { Elements, PartHooks } from '../internals/primitive'
import { fallbackText } from '../internals/text'
import { tooltipProviderOf } from '../internals/tooltip-provider'

/** The nodes the author wrote in each Text, which `truncate="middle"` sets aside. */
const written = new WeakMap<Element, readonly ChildNode[]>()

/** The string of content that is text alone. */
const stringOf = (nodes: Iterable<ChildNode>) => {
  let text = ''
  for (const node of nodes) {
    if (node.nodeType === 8) continue
    if (node.nodeType !== 3) return undefined
    text += (node as Text).data
  }
  return text.trim() || undefined
}

const textOf = (host: Element) =>
  host.getAttribute('text') ?? stringOf(written.get(host) ?? host.childNodes)

const text: PartHooks = {
  options(host) {
    const value = textOf(host)
    return { provider: tooltipProviderOf(host), ...(value !== undefined && { text: value }) }
  },
  bind(element, instance, { refresh }) {
    const doc = element.ownerDocument
    const spans = new Map<string, HTMLElement>()
    const spanOf = (name: string) => {
      let span = spans.get(name)
      if (!span) spans.set(name, (span = doc.createElement('span')))
      return span
    }
    const fallback = doc.createTextNode('')
    written.set(element, [...element.childNodes])
    const observer = new MutationObserver(changed)
    const observe = () => {
      observer.observe(element, {
        childList: true,
        characterData: true,
        subtree: true,
        attributeFilter: ['text'],
      })
      for (const node of written.get(element)!) observer.observe(node, { characterData: true })
    }
    function render() {
      observer.disconnect()
      const author = written.get(element)!
      const runs = getTruncatedTextRuns(instance.options as TruncatedTextOptions, {
        text: textOf(element),
      })
      let next: readonly ChildNode[] = author
      if (runs) {
        next = writeTruncatedTextRuns(runs, spanOf)
      } else if (!stringOf(author) && !author.some((node) => node.nodeType === 1)) {
        fallback.data = element.getAttribute('text') ?? ''
        next = [fallback]
      }
      const shown = element.childNodes
      if (next.length !== shown.length || next.some((node, index) => node !== shown[index])) {
        element.replaceChildren(...next)
      }
      observe()
    }
    function changed() {
      const own = new Set<ChildNode>([fallback, ...spans.values()])
      const added = [...element.childNodes].filter((node) => !own.has(node))
      if (added.length || !element.childNodes.length) written.set(element, added)
      refresh()
      render()
    }
    const stop = instance.watch((tracker) => {
      const { truncate, endLength } = instance.view(tracker).options as TruncatedTextOptions
      void [truncate, endLength]
      render()
    })
    return () => {
      stop()
      observer.disconnect()
      element.replaceChildren(...written.get(element)!)
      written.delete(element)
    }
  },
}

const parts: Elements<typeof truncatedTextPrimitive, typeof truncatedTextTags> = definePopup(
  truncatedTextPrimitive,
  truncatedTextTags,
  {
    parts: {
      root: { options: (host) => changeEvents(host, ['truncated']) },
      text,
      // A Popup the author left empty shows the whole string.
      popup: fallbackText(
        ({ state }) => getTruncatedTextPopupText(state as TruncatedTextView) || null,
      ),
    },
  },
)

/**
 * A text that shows its whole string in a tooltip only while it is cut: `<hamur-truncated-text>`
 * around `<hamur-truncated-text-text>` and the popup parts of a Tooltip.
 */
export const TruncatedText = {
  Root: parts.Root,
  Text: parts.Text,
  Portal: parts.Portal,
  Positioner: parts.Positioner,
  Popup: parts.Popup,
  Arrow: parts.Arrow,
}
