import {
  DestroyRef,
  ElementRef,
  Renderer2,
  afterRenderEffect,
  computed,
  effect,
  inject,
  numberAttribute,
  untracked,
} from '@angular/core'
import type { SignaturePadFormat, SignaturePadValue } from '@hamur/ui-core'
import {
  SignaturePadFieldLink,
  getSignaturePadControlText,
  getSignaturePadPaths,
  getSignaturePadValue,
  signaturePadPrimitive,
} from '@hamur/ui-dom/signature-pad'
import type { SignaturePadOptions, SignaturePadView } from '@hamur/ui-dom/signature-pad'
import { appendNodes } from '../internals/dom'
import { injectFieldContext } from '../internals/fieldContext'
import { injectFormContext } from '../internals/formContext'
import { injectModel } from '../internals/instanceModel'
import { injectLabelable } from '../internals/labelable'
import {
  createRoot,
  derived,
  generatedId,
  instanceOf,
  injectRoot,
  tokenOf,
} from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import { plain } from '../internals/primitiveForm'
import { lazy } from '../internals/refs'
import { injectSlotElement } from '../internals/slotElement'
import { injectSlotInput, appendSlotInput } from '../internals/slotInput'
import { markAdded } from '../internals/ssr'
import { placeAfter } from '../tree/hiddenInputs'

const numberOr = (fallback: number) => (value: unknown) =>
  value == null || value === '' ? fallback : numberAttribute(value, fallback)

export const toMinStrokeWidth = numberOr(1)
export const toMaxStrokeWidth = numberOr(3)
export const toFormat = (value: unknown) => (value ?? 'png') as SignaturePadFormat

/** The Root the part is placed within, else a detached one whose parts do nothing and warn once bound. */
function injectPadRoot(): Root {
  const found = inject(tokenOf(signaturePadPrimitive), { optional: true })
  if (found) return found
  const root = createRoot(signaturePadPrimitive)
  root.options = computed(() => ({ outside: true }))
  inject(DestroyRef).onDestroy(() => root.instance?.destroy())
  return root
}

/** The strokes the pad holds. */
export function injectSignaturePadValue() {
  const strokes = injectModel(injectRoot(signaturePadPrimitive), getSignaturePadValue)
  return computed(() => strokes().value as SignaturePadValue)
}

/**
 * The Root is its Field's control: it registers the strokes through `SignaturePadFieldLink`. The
 * hidden input the Field validates is its last child, and the status region its next sibling.
 */
export function injectSignaturePadRoot(_owner: object): PartHooks {
  const root = injectRoot(signaturePadPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const own = plain(injectFieldContext())
  const field = new Proxy(own, { get: (_, key) => own[key === 'name' ? 'nameProp' : key] })
  const form = injectFormContext()
  const labelable = injectLabelable()
  const scope = labelable.provided ? plain(labelable) : { ...plain(labelable) }
  const value = injectModel(root, getSignaturePadValue)
  const input = computed(() => ({
    id: root.id,
    field,
    form,
    labelable: scope,
    scope: undefined,
  }))
  const link = lazy(() => new SignaturePadFieldLink(instanceOf(root)))
  effect(() => {
    link().write(input())
    untracked(() => root.revision.update((count) => count + 1))
  })
  afterRenderEffect(() => {
    const next = input()
    void value()
    void root.options!()
    link().sync(next)
  })

  const hidden = injectSlotInput(root, 'hiddenInput')
  const status = injectSlotElement(root, 'status', 'div')
  own.validation.inputRef.current = hidden
  inject(DestroyRef).onDestroy(() => {
    if (own.validation.inputRef.current === hidden) own.validation.inputRef.current = null
  })
  effect(() => untracked(() => placeAfter(host, status.element)))
  return { root, ownField: true }
}

export const appendSignaturePadHiddenInput = appendSlotInput

/** A part with nothing of its own to wire: its Root, or the detached one outside a Root. */
export const injectSignaturePadPart = (_owner?: object): PartHooks => ({ root: injectPadRoot() })

const stateTexts = new WeakMap<HTMLElement, () => void>()

/** The Control's state text, its last child: "Empty" or "Signed", which describes it. */
export function injectSignaturePadControl(_owner: object): PartHooks {
  const root = injectPadRoot()
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const text = injectSlotElement(root, 'stateText', 'span')
  const id = generatedId(root, 'stateText', undefined)
  text.element.setAttribute('id', id)
  const content = injectModel(root, getSignaturePadControlText)
  effect((onCleanup) => {
    if (!text.present()) return
    const next = content().value as string
    untracked(() => {
      if (text.element.textContent !== next) text.element.textContent = next
    })
    const stop = untracked(() =>
      instanceOf(root)
        .part('stateText' as never, {})
        .register(id),
    )
    onCleanup(stop)
  })
  stateTexts.set(host, () => text.present() && appendNodes(host, text.element))
  return { root, ownField: true, props: () => ({ written: root.revision() }) }
}

export const appendSignaturePadStateText = (host: HTMLElement) => stateTexts.get(host)?.()

/** The ink: one `path` per stroke, the stroke in progress last with `data-drawing`. */
export function injectSignaturePadStrokes(_owner: object): PartHooks {
  const root = injectPadRoot()
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  // An SVG element keeps the case of its attribute names, which the renderer removes in lower case.
  host.removeAttribute('hamurSignaturePadStrokes')
  const renderer = inject(Renderer2)
  const paths = derived(root, (instance, tracker) => {
    const { state, options } = instance.view(tracker) as unknown as {
      state: SignaturePadView
      options: SignaturePadOptions
    }
    void state.revision
    void options.minStrokeWidth
    void options.maxStrokeWidth
    void getSignaturePadValue(state, options)
    return getSignaturePadPaths(instance)
  })
  const elements: Element[] = []
  effect(() => {
    const { paths: all, drawing } = paths().value
    untracked(() => {
      const wanted = drawing == null ? all : [...all, drawing]
      while (elements.length > wanted.length) elements.pop()!.remove()
      wanted.forEach((d, index) => {
        let element = elements[index]
        if (!element) {
          element = markAdded(renderer.createElement('path', 'svg') as Element)
          element.setAttribute('fill', 'currentColor')
          elements.push(element)
        }
        if (element.getAttribute('d') !== d) element.setAttribute('d', d)
        if (drawing != null && index === wanted.length - 1) element.setAttribute('data-drawing', '')
        else element.removeAttribute('data-drawing')
        if (element.parentNode !== host) appendNodes(host, element)
      })
    })
  })
  return { root }
}
