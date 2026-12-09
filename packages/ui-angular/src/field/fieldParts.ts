import { ElementRef, booleanAttribute, effect, inject, untracked } from '@angular/core'
import type { Provider } from '@angular/core'
import { fieldPrimitive } from '@hamur/ui-dom/field'
import type { FieldApi } from '@hamur/ui-dom/field'
import { FIELD_CONTEXT, FieldContext } from '../internals/fieldContext'
import { injectFormContext } from '../internals/formContext'
import { createBaseUiId } from '../internals/ids'
import { LABELABLE, injectLabelable, provideLabelable } from '../internals/labelable'
import { derived, injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import { plain } from '../internals/primitiveForm'
import { toRef } from '../internals/refs'
import { appendNodes } from '../internals/dom'
import { markAdded } from '../internals/ssr'
import { injectFieldsetDisabled } from '../fieldset/fieldsetParts'
import { FieldItem } from './parts'

interface Owner {
  [member: string]: any
  id(): string | undefined
}

export const toOptionalBoolean = (value: unknown) =>
  value === undefined || value === null ? undefined : booleanAttribute(value)

const apiOf = (root: Root) => instanceOf(root).api as FieldApi

const contexts = new WeakMap<Root, FieldContext>()
function contextOf(root: Root) {
  let context = contexts.get(root)
  if (!context) contexts.set(root, (context = new FieldContext(root, inject(LABELABLE))))
  return context
}

/** The Field's labelable scope and its context for the controls inside. */
export const provideFieldRoot: Provider[] = [
  provideLabelable,
  { provide: FIELD_CONTEXT, useFactory: () => contextOf(injectRoot(fieldPrimitive)) },
]

export const provideFieldItem: Provider = provideLabelable

export const injectFieldContextOf = () => contextOf(injectRoot(fieldPrimitive))

export const injectRunValidation = () => {
  const root = injectRoot(fieldPrimitive)
  return () => apiOf(root).validate()
}

export function injectFieldRoot(owner: { [member: string]: any }): PartHooks {
  const root = injectRoot(fieldPrimitive)
  const form = injectFormContext()
  const fieldsetDisabled = injectFieldsetDisabled()
  const scope = plain(injectLabelable())
  effect(() => {
    toRef(owner.actionsRef())?.set({ validate: () => apiOf(root).validate() })
  })
  return {
    root,
    options: () => ({
      validate: owner.validate(),
      form: form.value(),
      fieldsetDisabled: fieldsetDisabled(),
      labelable: scope,
    }),
  }
}

/** The props every message part of a Field has: its own key, its labelable scope and its id. */
function injectScoped(owner: Owner) {
  const key = createBaseUiId()
  const scope = plain(injectLabelable())
  return () => ({ key, scope, id: owner.id() ?? key })
}

function injectLabeled(owner: Owner, alone = false): PartHooks {
  const [props, root] = [injectScoped(owner), injectRoot(fieldPrimitive, alone)]
  const item = inject(FieldItem, { optional: true })
  return { root, props: () => ({ ...props(), itemDisabled: Boolean(item?.isDisabled()) }) }
}

export const injectFieldLabel = injectLabeled
export const injectFieldDescription = (owner: Owner) => injectLabeled(owner, true)

export function injectFieldItem(_owner: object): PartHooks {
  const key = createBaseUiId()
  return { props: () => ({ key }) }
}

type Message = string | string[] | null | undefined

/** The error element: it renders the message itself when the template gave it no content. */
export function injectFieldError(owner: Owner): PartHooks {
  const root = injectRoot(fieldPrimitive)
  const props = injectScoped(owner)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const message = derived(root, (instance, tracker) => {
    root.options?.()
    const { state, options } = instance.view(tracker) as { state: any; options: any }
    void [state.validityData, state.registeredName, options.name, options.invalid, options.form]
    void [options.disabled, options.fieldsetDisabled]
    return apiOf(root).errorMessage(props().key, owner.match()) as Message
  })
  let ownContent: boolean | undefined
  let nodes: Node[] = []
  effect(() => {
    const current = message().value
    untracked(() => {
      ownContent ??= host.childNodes.length === 0
      if (!ownContent) return
      for (const node of nodes) node.parentNode?.removeChild(node)
      const doc = host.ownerDocument
      if (Array.isArray(current) && current.length > 1) {
        const list = doc.createElement('ul')
        for (const text of current) {
          const item = doc.createElement('li')
          item.textContent = text
          appendNodes(list, item)
        }
        nodes = [list]
      } else {
        const text = Array.isArray(current) ? current[0] : current
        nodes = text ? [doc.createTextNode(text)] : []
      }
      appendNodes(host, ...nodes.map((node) => markAdded(node)))
    })
  })
  return { props }
}
