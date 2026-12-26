import { ElementRef, effect, inject, signal, untracked } from '@angular/core'
import type { TextareaAutosizeActions } from '@hamur/ui-core'
import type { Primitive } from '@hamur/ui-core/primitive/index'
import { textareaContent } from '@hamur/ui-dom/primitive/attributes'
import { injectModel } from '../internals/instanceModel'
import { dropAuthoredAttributes } from '../internals/ownAttributes'
import { injectRoot } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { injectSsrState, markAdded } from '../internals/ssr'
import { textareaAutosizePrimitive } from '@hamur/ui-dom/textarea-autosize'

interface Owner {
  [member: string]: any
}

const rowsOf = new WeakMap<object, () => string>()
const actions = new WeakMap<object, { current: TextareaAutosizeActions | null }>()

/**
 * `rows` is the part's: what the template writes, static or bound, is kept out of the element
 * and handed to the primitive, which ignores it with a warning. The first text is the textarea's content: a text node on the server, its default
 * value in the browser, which a form reset restores.
 */
export function injectTextareaAutosize(
  owner: Owner,
  primitive: Primitive = textareaAutosizePrimitive,
): PartHooks {
  const element = inject<ElementRef<HTMLTextAreaElement>>(ElementRef).nativeElement
  const ssr = injectSsrState()
  const hydrating = untracked(ssr.hydrating)
  const authorRows = signal(hydrating ? undefined : (element.getAttribute('rows') ?? undefined))
  dropAuthoredAttributes('rows')
  const root = injectRoot(primitive)
  const text = injectModel(root, (_, options) =>
    String(options.value ?? options.defaultValue ?? ''),
  )
  const ownRows = injectModel(root, (state) => String(state.initialRows))
  let written = hydrating ? (element.getAttribute('rows') ?? undefined) : undefined
  rowsOf.set(owner, () => {
    const dom = element.getAttribute('rows')
    if (dom !== null && dom !== written) queueMicrotask(() => authorRows.set(dom))
    return (written = ownRows().value)
  })
  const actionsRef = { current: null }
  actions.set(owner, actionsRef)
  const node = ssr.server
    ? element.appendChild(markAdded(element.ownerDocument.createTextNode('')))
    : null
  let shown = false
  effect(() => {
    const next = text().value
    untracked(() => {
      if (node) node.data = textareaContent(next)
      else if (!shown && element.defaultValue !== next) element.defaultValue = next
      shown = true
    })
  })
  return {
    attrs: () => ({ value: undefined, rows: undefined }),
    options: () => {
      const style = owner.styleFn()
      return {
        rows: authorRows(),
        actionsRef,
        onHeightChange: (height: number) => owner.heightChange.emit(height),
        authorStyle: typeof style === 'function' ? style({}) : style,
      }
    },
  }
}

/** The `rows` host binding: the part's, written after the template's own binding. */
export const injectOwnRows = (owner: object) => rowsOf.get(owner)!

/** Sizes the textarea again, after its value was written from script. */
export const injectUpdateHeight = (owner: object) => () =>
  actions.get(owner)?.current?.updateHeight()
