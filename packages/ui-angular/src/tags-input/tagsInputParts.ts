import {
  ApplicationRef,
  DestroyRef,
  ElementRef,
  Renderer2,
  afterEveryRender,
  afterRenderEffect,
  computed,
  effect,
  inject,
  numberAttribute,
  untracked,
} from '@angular/core'
import { DEFAULT_TAGS_INPUT_DELIMITERS } from '@hamur/ui-core'
import type { TagsInputChangeDetails } from '@hamur/ui-core'
import { writeAttributes } from '@hamur/ui-dom/primitive/attributes'
import { joinIds } from '@hamur/ui-dom/primitive/attributes'
import { TagsInputFieldLink, getTagsInputCount, tagsInputPrimitive } from '@hamur/ui-dom/tags-input'
import type { TagsInputApi, TagsInputView } from '@hamur/ui-dom/tags-input'
import { injectDirection } from '../internals/direction'
import { injectFieldContext } from '../internals/fieldContext'
import { injectFormContext } from '../internals/formContext'
import { createBaseUiId } from '../internals/ids'
import { injectModel } from '../internals/instanceModel'
import { injectLabelable } from '../internals/labelable'
import { injectOptimistic } from '../internals/optimistic'
import { derived, injectRoot, instanceOf, renderNow } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import { plain } from '../internals/primitiveForm'
import { lazy } from '../internals/refs'
import { injectSlotElement } from '../internals/slotElement'
import { injectSsrState, markAdded } from '../internals/ssr'
import { injectNaming, injectTag, injectTagPart, injectTagText } from '../internals/tagParts'
import { placeAfter } from '../tree/hiddenInputs'

interface Owner {
  [member: string]: any
}

/** `valueChange`: once per gesture; `details.cancel()` keeps the value and the text. */
export interface TagsInputValueChangeEvent {
  value: string[]
  details: TagsInputChangeDetails
}

export const toDelimiters = (value: readonly string[] | undefined) =>
  value ?? DEFAULT_TAGS_INPUT_DELIMITERS

export const toMax = (value: unknown) =>
  value == null || value === '' ? Infinity : numberAttribute(value)

/** One hidden input per tag, which submits it under the name: the `nameInput` slot, keyed by its index. */
function injectNameInputs(root: Root, onChange: () => void) {
  const renderer = inject(Renderer2)
  const evaluated = derived(root, (instance, tracker) => {
    const { value } = instance.view(tracker).state as TagsInputView
    return value.map((_, index) =>
      instance.part('nameInput' as never, { key: index }).evaluate({ key: index }, tracker),
    )
  })
  const elements: HTMLInputElement[] = []
  const written: Map<string, string>[] = []
  effect(() => {
    const entries = evaluated().value
    untracked(() => {
      const present = entries.filter((entry) => entry.present).length
      while (elements.length > present) {
        elements.pop()!.remove()
        written.pop()
      }
      entries
        .filter((entry) => entry.present)
        .forEach((entry, index) => {
          if (!elements[index]) {
            elements[index] = markAdded(renderer.createElement('input') as HTMLInputElement)
            written[index] = new Map()
          }
          writeAttributes(elements[index], entry.attrs, written[index])
        })
      onChange()
    })
  })
  inject(DestroyRef).onDestroy(() => elements.forEach((element) => element.remove()))
  return elements
}

const tails = new WeakMap<HTMLElement, () => void>()

/**
 * The Root's Field side, its validation input and one hidden input per tag after its content, the
 * status region after it, the order of the tags after each render, and the callbacks that are
 * inputs. It binds after the parts inside it.
 */
export function injectTagsInputRoot(owner: Owner): PartHooks {
  const root = injectRoot(tagsInputPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const direction = injectDirection()
  const own = plain(injectFieldContext())
  const form = injectFormContext()
  const labelable = injectLabelable()
  const scope = plain(labelable)
  const value = injectModel(root, (state) => state.value)
  const input = computed(() => ({
    id: (scope.controlId ?? root.id) as string,
    field: own,
    form,
    labelable: scope,
    scope: undefined,
  }))
  const link = lazy(() => new TagsInputFieldLink(instanceOf(root)))
  effect(() => {
    link().write(input())
    // The List's name check reads what the write kept of the Field's label.
    untracked(() => root.revision.update((count) => count + 1))
  })
  afterRenderEffect(() => {
    const next = input()
    void value()
    link().sync(next)
  })

  const validation = injectSlotElement<HTMLInputElement>(root, 'hiddenInput', 'input')
  const status = injectSlotElement(root, 'status', 'div')
  own.validation.inputRef.current = validation.element
  inject(DestroyRef).onDestroy(() => {
    if (own.validation.inputRef.current === validation.element)
      own.validation.inputRef.current = null
  })

  let ready = false
  let names: HTMLInputElement[] = []
  const place = () => {
    if (!ready) return
    const nodes = [validation.element, ...names]
    const placed = nodes.every(
      (node, index) => node.parentNode === host && node.nextSibling === (nodes[index + 1] ?? null),
    )
    if (!placed) for (const node of nodes) host.appendChild(node)
  }
  names = injectNameInputs(root, place)
  tails.set(host, () => {
    ready = true
    place()
  })
  effect(() => untracked(() => placeAfter(host, status.element)))

  if (!injectSsrState().server) {
    afterEveryRender(() =>
      (instanceOf(root).api as unknown as TagsInputApi).runtime.controller.list.syncOrder(),
    )
  }

  const optimistic = [
    injectOptimistic(root, owner, 'value'),
    injectOptimistic(root, owner, 'inputValue', 'value'),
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
    options: () => ({
      ...optimistic[0](),
      ...optimistic[1](),
      direction: direction(),
      flush,
      validateTag: owner.validateTag(),
      canMove: owner.canMove(),
      onTagReject: (rejections: unknown, details: unknown) =>
        owner.tagReject.emit({ rejections, details }),
    }),
  }
}

/** Appends the validation input and the hidden inputs to the Root's content. */
export const appendTagsInputInputs = (host: HTMLElement) => tails.get(host)!()

/**
 * The List: it is named by the Field's label unless the template names it. The Root's revision is
 * a prop, so that the primitive's name check reads the List again once the Field's label is written.
 */
export function injectTagsInputList(_owner: Owner): PartHooks {
  const root = injectRoot(tagsInputPrimitive)
  const naming = injectNaming(inject<ElementRef<HTMLElement>>(ElementRef).nativeElement, false)
  return { props: (authored) => ({ ...naming(authored), written: root.revision() }) }
}

export const injectTagsInputTag = (owner: Owner): PartHooks =>
  injectTag(owner, { disabled: false, removable: true } as const)

export const injectTagsInputTagContent = (_owner: Owner): PartHooks =>
  injectTagPart('TagsInput', 'tagContent')

export const injectTagsInputTagText = (_owner: Owner): PartHooks => injectTagText('TagsInput')

export const injectTagsInputTagEditInput = (_owner: Owner): PartHooks =>
  injectTagPart('TagsInput', 'tagEditInput')

export const injectTagsInputTagRemove = (_owner: Owner): PartHooks =>
  injectTagPart('TagsInput', 'tagRemove')

/**
 * The Input binds before the parts that render it (an Autocomplete's Input on the same element),
 * and is described by the count of tags, its next sibling, then by the Field's description.
 */
export function injectTagsInputInput(_owner: Owner): PartHooks {
  const root = injectRoot(tagsInputPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const countId = createBaseUiId()
  const count = injectSlotElement(root, 'count', 'span')
  count.element.id = countId
  const text = injectModel(root, (state, options) =>
    getTagsInputCount(state as TagsInputView, options as never),
  )
  effect(() => {
    const next = text().value
    untracked(() => {
      if (count.element.textContent !== next) count.element.textContent = next
      placeAfter(host, count.element)
    })
  })
  const typed = injectModel(root, (state) => (state as TagsInputView).inputValue)
  const show = (element: HTMLInputElement, next: string) => {
    if (element.value !== next) element.value = next
  }
  effect(() => {
    const next = typed().value
    untracked(() => show(host as HTMLInputElement, next))
  })
  return {
    early: true,
    props: () => ({ restoreText: true }),
    attrs: (own) => ({
      'aria-describedby': joinIds(countId, own['aria-describedby'] as string | undefined),
    }),
  }
}
