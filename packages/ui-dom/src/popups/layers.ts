import { composingKey } from './event'
import { contains } from '@hamur/ui-utils/shadowDom'

/** One open popup on the layer stack (01 · Popup layer). */
export interface PopupLayer {
  /** The popup's element, once bound. */
  element(): Element | null
  /** The element that opened it; a layer whose element holds it is the parent. */
  trigger(): Element | null
  /** Whether Escape closes this layer. */
  escapeKey(): boolean
  /** Closes the layer for an Escape keydown; returns whether the close was accepted. */
  escape(event: KeyboardEvent): boolean
  /** A nested layer opened (its elements count as inside this one) or closed. */
  nested?(child: PopupLayer, open: boolean): void
  parent?: PopupLayer | undefined
}

interface DocumentLayers {
  readonly stack: PopupLayer[]
  remove: () => void
}

interface Realm {
  readonly documents: WeakMap<Document, DocumentLayers>
}

// Versioned and on `globalThis`, so two copies of dom on a page share one stack and one listener
// per document.
const KEY = Symbol.for('@hamur/ui-dom/popups/layers@1')
const scope = globalThis as typeof globalThis & { [KEY]?: Realm }
const realm: Realm = (scope[KEY] ??= { documents: new WeakMap() })

function onKeyDown(this: Document, event: KeyboardEvent) {
  // Key code 229: an IME is composing, and Escape closes its menu first.
  if (event.key !== 'Escape' || composingKey(event)) {
    return
  }
  const stack = realm.documents.get(this)?.stack ?? []
  for (let index = stack.length - 1; index >= 0; index -= 1) {
    const layer = stack[index]
    if (layer.escapeKey()) {
      if (layer.escape(event)) {
        event.preventDefault()
      }
      return
    }
  }
}

/** The open layers of `doc`, innermost last. */
export function getLayers(doc: Document): readonly PopupLayer[] {
  return realm.documents.get(doc)?.stack ?? []
}

/**
 * Puts `layer` on top of `doc`'s stack, its parent the innermost open layer whose element holds
 * its trigger. The document's one keydown listener is added with the first layer.
 */
export function pushLayer(doc: Document, layer: PopupLayer) {
  let entry = realm.documents.get(doc)
  if (!entry) {
    entry = { stack: [], remove: () => {} }
    realm.documents.set(doc, entry)
  }
  if (entry.stack.includes(layer)) {
    return
  }
  if (!entry.stack.length) {
    doc.addEventListener('keydown', onKeyDown)
    entry.remove = () => doc.removeEventListener('keydown', onKeyDown)
  }
  const trigger = layer.trigger()
  layer.parent = [...entry.stack]
    .reverse()
    .find((candidate) => trigger != null && contains(candidate.element(), trigger))
  entry.stack.push(layer)
  layer.parent?.nested?.(layer, true)
}

/** Takes `layer` off `doc`'s stack; the listener goes with the last layer. */
export function popLayer(doc: Document, layer: PopupLayer) {
  const entry = realm.documents.get(doc)
  const index = entry?.stack.indexOf(layer) ?? -1
  if (!entry || index === -1) {
    return
  }
  entry.stack.splice(index, 1)
  layer.parent?.nested?.(layer, false)
  layer.parent = undefined
  if (!entry.stack.length) {
    entry.remove()
    entry.remove = () => {}
  }
}
