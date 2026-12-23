import { DestroyRef, ElementRef, computed, inject, signal } from '@angular/core'
import type { Signal } from '@angular/core'
import { tooltipProviderPrimitive } from '@hamur/ui-dom/tooltip'
import {
  getTruncatedTextPopupText,
  getTruncatedTextRuns,
  truncatedTextPrimitive,
  writeTruncatedTextRuns,
} from '@hamur/ui-dom/truncated-text'
import type { TruncatedTextOptions } from '@hamur/ui-dom/truncated-text'
import { useContent } from '../internals/content'
import { injectModel } from '../internals/instanceModel'
import { injectRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { markAdded } from '../internals/ssr'

const authored = new WeakMap<HTMLElement, () => void>()

const meaningful = (node: ChildNode) =>
  node.nodeType === 1 || (node.nodeType === 3 && (node as Text).data.trim() !== '')

/**
 * What the part shows while the template gave it no content of its own, known once that content is
 * in (`readTruncatedTextContent`). Returns whether the template gave content.
 */
function injectContent(read: () => unknown) {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const own = signal<boolean | undefined>(undefined)
  authored.set(host, () => own.set(Array.from(host.childNodes).some(meaningful)))
  const content = computed(() => (own() === false ? read() : undefined))
  useContent(host, content, () => own() === false)
  return own
}

export function readTruncatedTextContent(host: HTMLElement) {
  authored.get(host)!()
}

/**
 * The Text: the runs of `truncate="middle"`, or `text` in an empty element. It takes the
 * nearest `Tooltip.Provider`'s delays. A Text with content of its own has no string to split.
 */
export function injectTruncatedTextText(owner: { text: Signal<string | undefined> }): PartHooks {
  const provider = inject(tokenOf(tooltipProviderPrimitive), { optional: true })
  const root = injectRoot(truncatedTextPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const layout = injectModel(
    root,
    (_, options: TruncatedTextOptions) => `${options.truncate}:${options.endLength}`,
  )
  const spans = new Map<string, HTMLElement>()
  const spanOf = (name: string) => {
    let span = spans.get(name)
    if (!span) spans.set(name, (span = markAdded(host.ownerDocument.createElement('span'))))
    return span
  }
  inject(DestroyRef).onDestroy(() => spans.forEach((span) => span.remove()))
  const own = injectContent(() => {
    void layout()
    const text = owner.text()
    const runs = getTruncatedTextRuns(instanceOf(root).options as TruncatedTextOptions, { text })
    return runs ? writeTruncatedTextRuns(runs, spanOf) : text
  })
  return {
    props: () => ({
      provider: provider ? instanceOf(provider) : null,
      ...(own() && { text: undefined }),
    }),
  }
}

/** The Popup shows the whole string while the template gave it no content. */
export function injectTruncatedTextPopup(_owner: object): PartHooks {
  const text = injectModel(injectRoot(truncatedTextPrimitive), getTruncatedTextPopupText)
  injectContent(() => text().value)
  return {}
}
