import {
  DOCUMENT,
  DestroyRef,
  InjectionToken,
  afterEveryRender,
  afterNextRender,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core'
import type { EmbeddedViewRef, Signal, TemplateRef, ViewContainerRef } from '@angular/core'
import { applyPlainProps, createAppliedProps, removeListeners } from './applyProps'
import { createBaseUiId } from './ids'
import { usePortalBubbling } from './insidePressScope'
import { injectSsrState } from './ssr'
import { appendNodes } from './dom'

/** The portal a popup part is rendered in. Provided by the portal directive, read by the focus manager and nested portals. */
export const PORTAL_CONTEXT = new InjectionToken<FloatingPortalHandle>('BaseUiPortal')

export const injectPortalContext = () => inject(PORTAL_CONTEXT, { optional: true })

export interface FloatingPortalOptions {
  template: TemplateRef<unknown>
  viewContainer: ViewContainerRef
  /** Whether the portal's content exists (`mounted || keepMounted`). */
  present: () => boolean
  /** An element, a `{ current }` object, a function returning one, or `null` for none. */
  container: () => any
  /** The props for the portal element (attributes, `className`, `style`), merged by the caller. */
  getProps: () => Record<string, any>
}

export interface FloatingPortalHandle {
  /** The portal element, the one the content is moved into. It exists from construction. */
  readonly element: HTMLElement
  /** Signal of the portal element while it is in its container. */
  readonly portalNode: Signal<HTMLElement | null>
}

/**
 * The shared part of `Dialog.Portal` and `Menu.Portal`. The directive sits on an `ng-template`:
 * while `present()` the template is instantiated, its root nodes are moved into a `div` the
 * directive creates, and the `div` is appended to the container. Context stays the template's
 * declaration context, so the content finds its roots after the move. Call from the directive's
 * constructor.
 */
export function useFloatingPortal(options: FloatingPortalOptions): FloatingPortalHandle {
  const parent = inject(PORTAL_CONTEXT, { optional: true, skipSelf: true })
  const doc = inject(DOCUMENT)
  const ssr = injectSsrState()
  const element = doc.createElement('div')
  const uniqueId = createBaseUiId()
  const applied = createAppliedProps()
  const portalNode = signal<HTMLElement | null>(null)
  const retry = signal(0)
  let view: EmbeddedViewRef<unknown> | null = null
  let destroyed = false

  function resolveContainer(): Element | null {
    let value = options.container()
    if (value === null) {
      return null
    }
    if (typeof value === 'function') {
      value = value()
    }
    const resolved =
      value && typeof value === 'object' && 'current' in value ? value.current : value
    return resolved ?? untracked(() => parent?.portalNode()) ?? doc.body
  }

  // Write the element's props whenever the caller's change.
  effect(() => {
    const props = options.getProps()
    untracked(() => {
      applyPlainProps(element, { ...props, id: uniqueId, 'data-base-ui-portal': '' }, applied)
    })
  })

  // Create or destroy the content and move the element to the container. The container is read
  // again when the portal's own inputs change: a ref object can be filled by an element that
  // attaches later in the same pass, so an empty one is retried after the next render.
  effect(() => {
    // Like upstream's portal, the content renders once the portal has mounted: not on the server,
    // and not in the render that hydrates.
    const present = options.present() && !ssr.server && !ssr.hydrating()
    retry()
    parent?.portalNode()
    const container = present ? resolveContainer() : null
    untracked(() => {
      if (destroyed) {
        return
      }
      if (!present || !container) {
        if (!present) {
          teardown()
        }
        const raw = options.container()
        if (present && raw && typeof raw === 'object' && 'current' in raw && raw.current === null) {
          afterNextRender(() => {
            if (!destroyed) {
              retry.update((count) => count + 1)
            }
          })
        }
        return
      }
      if (element.parentNode !== container) {
        appendNodes(container, element)
      }
      portalNode.set(element)
      if (!view) {
        view = options.viewContainer.createEmbeddedView(options.template)
        appendNodes(element, ...view.rootNodes)
        view.detectChanges()
      }
    })
  })

  // A ref's element can be replaced without any input of the portal changing, and the old one
  // takes the portal with it. React reads the ref again on every render of the portal.
  afterEveryRender(() => {
    const raw = untracked(options.container)
    if (
      view &&
      raw &&
      typeof raw === 'object' &&
      'current' in raw &&
      raw.current &&
      raw.current !== element.parentNode
    ) {
      retry.update((count) => count + 1)
    }
  })

  function teardown() {
    if (view) {
      view.destroy()
      view = null
    }
    element.remove()
    portalNode.set(null)
  }

  usePortalBubbling(portalNode)

  inject(DestroyRef).onDestroy(() => {
    destroyed = true
    teardown()
    removeListeners(element, applied)
  })

  return {
    element,
    portalNode: portalNode.asReadonly(),
  }
}
