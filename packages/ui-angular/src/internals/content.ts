import {
  DestroyRef,
  InjectionToken,
  Injector,
  TemplateRef,
  ViewContainerRef,
  effect,
  inject,
  untracked,
} from '@angular/core'
import type { EmbeddedViewRef } from '@angular/core'
import { replaceChildNodes } from './dom'
import { injectSsrState, markAdded } from './ssr'

/**
 * Renders content that is not text or a DOM node into an element: the labels a value popup shows
 * (`items`, `Select.Value`'s `placeholder` and function `children`) are `unknown` values. The
 * default renderer handles text, numbers, DOM nodes, templates and arrays of them; provide this to
 * render anything else (the neutral test layer renders its element model through it).
 */
export interface ContentRenderer {
  /** Renders `content` in the host. Called again with the next content: it keeps what it can. */
  render(host: HTMLElement, content: unknown, injector: Injector): void
  /** Removes what `render` put in the host. */
  clear(host: HTMLElement): void
}

export const CONTENT_RENDERER = new InjectionToken<ContentRenderer>('BaseUiContentRenderer')

/** What a template label receives as its context. */
export interface ContentTemplateContext {
  $implicit: unknown
}

function isPrimitive(content: unknown) {
  return typeof content === 'string' || typeof content === 'number'
}

function isEmpty(content: unknown) {
  return content == null || typeof content === 'boolean'
}

/** Whether a part's host is the comment of an `<ng-container>` rather than an element. */
export function isContainerHost(host: Node): host is Comment {
  return host.nodeType === 8
}

/**
 * Keeps `getContent()` rendered in the host: text and numbers as text, a DOM node as itself, a
 * template as an embedded view, an array of them in order, and anything else through the
 * `CONTENT_RENDERER`. The host's own content is left alone when `isManaged()` is false. Call
 * from an injection context.
 *
 * The host may be the comment of an `<ng-container>`: the content is then rendered as its
 * siblings, just before it, with no element around it (upstream's parts that render a fragment).
 *
 * The text nodes it writes are marked as added (`markAdded`), so the hydrating client removes the
 * server's and writes its own: the host is then as empty as its template, and a part that reads
 * whether the template gave the host content of its own reads the template's.
 */
export function useContent(
  host: HTMLElement | Comment,
  getContent: () => unknown,
  isManaged: () => boolean = () => true,
) {
  const ssr = injectSsrState()
  const anchor = isContainerHost(host) ? host : null
  /** The nodes written next to an `<ng-container>`'s comment. */
  let written: Node[] = []
  const write = (nodes: Node[]) => {
    if (!anchor) {
      replaceChildNodes(host, ...nodes)
      return
    }
    for (const node of written) {
      node.parentNode?.removeChild(node)
    }
    // On the server, an empty comment first: the parsed HTML would join the text before the
    // container with this text, and the client could not remove this text alone.
    written =
      ssr.server && nodes.length > 0
        ? [markAdded(host.ownerDocument.createComment('')), ...nodes]
        : nodes
    const parent = anchor.parentNode
    for (const node of written) {
      parent?.insertBefore(node, anchor)
    }
  }
  const text = (data: string) => markAdded(host.ownerDocument.createTextNode(data))
  const renderer = anchor ? null : inject(CONTENT_RENDERER, { optional: true })
  const viewContainer = inject(ViewContainerRef)
  const injector = inject(Injector)
  let renderedByRenderer = false
  let views: EmbeddedViewRef<unknown>[] = []
  let last: unknown = Symbol('none')

  const clear = () => {
    for (const view of views) {
      view.destroy()
    }
    views = []
  }

  const clearRenderer = () => {
    if (renderedByRenderer) {
      renderedByRenderer = false
      renderer?.clear(host as HTMLElement)
    }
  }

  const append = (content: unknown, target: Node[]) => {
    if (isEmpty(content)) {
      return
    }
    if (isPrimitive(content)) {
      target.push(text(String(content)))
    } else if (typeof Node !== 'undefined' && content instanceof Node) {
      target.push(content)
    } else if (content instanceof TemplateRef) {
      const view = viewContainer.createEmbeddedView(content as TemplateRef<unknown>, {
        $implicit: undefined,
      })
      views.push(view)
      view.detectChanges()
      target.push(...view.rootNodes)
    } else if (Array.isArray(content)) {
      for (const item of content) {
        append(item, target)
      }
    } else {
      target.push(text(String(content)))
    }
  }

  const needsRenderer = (content: unknown): boolean =>
    Array.isArray(content)
      ? content.some(needsRenderer)
      : !(
          isEmpty(content) ||
          isPrimitive(content) ||
          (typeof Node !== 'undefined' && content instanceof Node) ||
          content instanceof TemplateRef
        )

  effect(() => {
    const content = getContent()
    const managed = isManaged()
    untracked(() => {
      if (!managed) {
        return
      }
      if (Object.is(content, last)) {
        return
      }
      last = content
      clear()
      if (renderer && needsRenderer(content)) {
        if (!renderedByRenderer) {
          host.textContent = ''
        }
        renderedByRenderer = true
        renderer.render(host as HTMLElement, content, injector)
        return
      }
      clearRenderer()
      if (isEmpty(content)) {
        write([])
        return
      }
      if (isPrimitive(content)) {
        const current = anchor ? written.filter((node) => node.nodeType !== 8) : host.childNodes
        if (
          current.length !== 1 ||
          current[0].nodeType !== 3 ||
          (current[0] as Text).data !== String(content)
        ) {
          write([text(String(content))])
        }
        return
      }
      const nodes: Node[] = []
      append(content, nodes)
      write(nodes)
    })
  })

  inject(DestroyRef).onDestroy(() => {
    clear()
    clearRenderer()
    if (anchor) {
      write([])
    }
  })
}
