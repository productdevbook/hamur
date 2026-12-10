import { DestroyRef, effect, inject } from '@angular/core'
import { injectCSP } from './csp'
import { appendNodes } from './dom'
import { injectSsrState, markAdded } from './ssr'

export interface InlineStyleOptions {
  /** The CSS text of the element. */
  css: string
  /** An element of the document the `<style>` goes in (the document's head). */
  element: Element
  /** On the server and in the render that hydrates the element goes right before `element`, where upstream renders it, not in the head. */
  beforeOnServer?: boolean
}

/**
 * Renders an inline `<style>` element in the document's head for a part that needs one, as
 * upstream's parts do. The nearest `CSPProvider` decides: the element carries its `nonce`, and it
 * is not rendered (or removed) while `disableStyleElements` is true. Call from a constructor.
 */
export function useInlineStyle(options: InlineStyleOptions) {
  const csp = injectCSP()
  const ssr = options.beforeOnServer ? injectSsrState() : undefined
  let style: HTMLStyleElement | undefined

  const remove = () => {
    style?.remove()
    style = undefined
  }

  effect(() => {
    const { nonce, disableStyleElements } = csp()
    remove()
    if (disableStyleElements) {
      return
    }
    const document = options.element.ownerDocument
    style = document.createElement('style')
    if (nonce !== undefined) {
      style.setAttribute('nonce', nonce)
    }
    style.textContent = options.css
    if (ssr && (ssr.server || ssr.hydrating()) && options.element.parentNode) {
      options.element.parentNode.insertBefore(markAdded(style), options.element)
    } else {
      appendNodes(document.head, style)
    }
  })

  inject(DestroyRef).onDestroy(remove)
}
