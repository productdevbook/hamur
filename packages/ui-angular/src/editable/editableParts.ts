import {
  ApplicationRef,
  DestroyRef,
  ElementRef,
  Renderer2,
  afterRenderEffect,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core'
import type { Signal } from '@angular/core'
import {
  EditableFieldLink,
  editablePrimitive,
  getEditableDraft,
  warnEditableInputProps,
} from '@hamur/ui-dom/editable'
import type { EditableView } from '@hamur/ui-dom/editable'
import { writeAttributes } from '@hamur/ui-dom/primitive/attributes'
import { useContent } from '../internals/content'
import { injectFieldContext } from '../internals/fieldContext'
import { injectFormContext } from '../internals/formContext'
import { injectModel } from '../internals/instanceModel'
import { injectLabelable } from '../internals/labelable'
import { useLabelableId, useObservedAttribute } from '../internals/labelableHooks'
import { injectOptimistic } from '../internals/optimistic'
import { dropAuthoredAttributes } from '../internals/ownAttributes'
import {
  bindSlot,
  createRoot,
  evaluation,
  injectRoot,
  instanceOf,
  renderNow,
  tokenOf,
} from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import { plain } from '../internals/primitiveForm'
import { lazy } from '../internals/refs'
import { injectSsrState, markAdded } from '../internals/ssr'
import { placeAfter } from '../tree/hiddenInputs'

interface Owner {
  [member: string]: any
}

const none = computed(() => ({}))

/** A slot the Root renders as an element of its own, its attributes written from the slot's evaluation. */
function injectSlotElement(root: Root, slot: string, tag: string) {
  const element = markAdded(inject(Renderer2).createElement(tag) as HTMLElement)
  const evaluated = evaluation(root, slot, none)
  const written = new Map<string, string>()
  effect(() => {
    const attrs = evaluated.attrs()
    untracked(() => writeAttributes(element, attrs, written))
  })
  bindSlot(root, slot, () => (evaluated.present() ? element : null), none, undefined, {
    presence: false,
  })
  inject(DestroyRef).onDestroy(() => element.remove())
  return { element, present: evaluated.present }
}

const tails = new WeakMap<HTMLElement, () => void>()

/** The Root's Field side, its two hidden inputs after its content and the status region after it. */
export function injectEditableRoot(owner: Owner): PartHooks {
  const root = injectRoot(editablePrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const own = plain(injectFieldContext())
  const form = injectFormContext()
  const labelable = injectLabelable()
  const scope = labelable.provided ? plain(labelable) : { ...plain(labelable) }
  const value = injectModel(root, (state) => state.value)
  const input = computed(() => ({
    id: (scope.controlId ?? root.id) as string,
    field: own,
    form,
    labelable: scope,
    scope: undefined,
  }))
  const link = lazy(() => new EditableFieldLink(instanceOf(root)))
  effect(() => link().write(input()))
  afterRenderEffect(() => {
    const next = input()
    void value()
    link().sync(next)
  })

  const validation = injectSlotElement(root, 'hiddenInput', 'input')
  const named = injectSlotElement(root, 'nameInput', 'input')
  const status = injectSlotElement(root, 'status', 'div')
  own.validation.inputRef.current = validation.element
  inject(DestroyRef).onDestroy(() => {
    if (own.validation.inputRef.current === validation.element)
      own.validation.inputRef.current = null
  })

  let ready = false
  const place = () => {
    if (!ready) return
    const wanted = untracked(named.present)
    if (!wanted) named.element.remove()
    const nodes = wanted ? [validation.element, named.element] : [validation.element]
    const placed = nodes.every(
      (node, index) => node.parentNode === host && node.nextSibling === (nodes[index + 1] ?? null),
    )
    if (!placed) for (const node of nodes) host.appendChild(node)
  }
  tails.set(host, () => {
    ready = true
    place()
  })
  effect(() => {
    void named.present()
    untracked(place)
  })
  effect(() => untracked(() => placeAfter(host, status.element)))

  const optimistic = [
    injectOptimistic(root, owner, 'value'),
    injectOptimistic(root, owner, 'inputValue', 'value'),
    injectOptimistic(root, owner, 'editing'),
  ]
  const render = renderNow(inject(ApplicationRef))
  const flush = (fn: () => void) => {
    fn()
    render()
  }
  return {
    root,
    ownField: true,
    late: true,
    options: () => Object.assign({ flush }, ...optimistic.map((options) => options())),
  }
}

/** Appends the validation input and, with a name, the hidden input to the Root's content. */
export const appendEditableInputs = (host: HTMLElement) => tails.get(host)!()

/** The Preview is the Field's labelable while not editing, and shows the value or the placeholder. */
export function injectEditablePreview(owner: Owner): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const model = injectModel(injectRoot(editablePrimitive), (state, options) => ({
    editing: state.editing as boolean,
    text: (state.value === '' ? options.placeholder : state.value) as string | undefined,
  }))
  // A native button is labelable: the label's `for` would name it and press it.
  const labelableId = useLabelableId({
    id: () => (owner.nativeButton() ? null : owner.id()),
    enabled: () => !model().value.editing,
  })
  const id = computed(() => (owner.nativeButton() ? (owner.id() ?? labelableId()) : labelableId()))
  let managed: boolean | undefined
  useContent(
    host,
    () => model().value.text,
    () => (managed ??= host.childNodes.length === 0),
  )
  const label = useObservedAttribute(host, 'aria-label')
  return {
    attrs: () => ({ id: id() }),
    props: () => ({ 'aria-label': label() ?? undefined }),
  }
}

/**
 * The Input is the Field's labelable while editing. Its text is the draft the part holds: a name
 * or a value written on it is dropped with a warning, and a text the primitive did not take (a
 * refused change) is written back before the next key.
 */
export function injectEditableInput(owner: Owner): PartHooks {
  const host = inject<ElementRef<HTMLInputElement | HTMLTextAreaElement>>(ElementRef).nativeElement
  const ssr = injectSsrState()
  const renderer = inject(Renderer2)
  const textarea = host.tagName === 'TEXTAREA'
  // While hydrating, the server's part wrote the element's `value`.
  if (!untracked(ssr.hydrating)) {
    warnEditableInputProps({
      value: host.getAttribute('value') ?? (host.value || undefined),
      name: host.getAttribute('name') ?? undefined,
    })
  }
  dropAuthoredAttributes('name', 'value')
  const model = injectModel(injectRoot(editablePrimitive), (state) => ({
    editing: state.editing as boolean,
    draft: getEditableDraft(state as EditableView),
  }))
  const id = useLabelableId({ id: () => owner.id(), enabled: () => model().value.editing })
  let shown = false
  effect(() => {
    const { draft } = model().value
    untracked(() => {
      if (ssr.server) return
      // A textarea's text is its default value, as the server renders it.
      if (!shown && textarea && host.defaultValue === '') host.defaultValue = draft
      shown = true
      if (host.value === draft) return
      // The consumer's text for the draft can arrive after the edit selected the Input.
      const selected =
        host.value !== '' && host.selectionStart === 0 && host.selectionEnd === host.value.length
      host.value = draft
      if (selected) host.select()
    })
  })
  return {
    attrs: () => (textarea ? { id: id(), value: undefined } : { id: id() }),
    props: () => ({ multiline: textarea }),
    bound(instance, element) {
      const restore = () => {
        const draft = getEditableDraft(instance.state as EditableView)
        const field = element as HTMLInputElement
        if (field.value !== draft) field.value = draft
      }
      return renderer.listen(element, 'input', restore)
    },
  }
}

/** A trigger outside a Root renders on an instance of its own, whose `outside` option disables it. */
export function injectEditableTrigger(_owner: object): PartHooks {
  if (inject(tokenOf(editablePrimitive), { optional: true })) return {}
  const root = createRoot(editablePrimitive)
  root.options = signal({ outside: true }) as Signal<Record<string, unknown>>
  inject(DestroyRef).onDestroy(() => root.instance?.destroy())
  return { root }
}
