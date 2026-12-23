import {
  DestroyRef,
  ElementRef,
  Renderer2,
  afterRenderEffect,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core'
import type { Signal } from '@angular/core'
import type {
  AvailabilityActiveCell,
  AvailabilityGridLayout,
  AvailabilityRange,
} from '@hamur/ui-core'
import {
  AvailabilityGridFieldLink,
  availabilityGridPrimitive,
  getAvailabilityGridActiveCell,
  getAvailabilityGridData,
  getAvailabilityGridDayText,
  getAvailabilityGridLevelText,
  getAvailabilityGridTimeText,
} from '@hamur/ui-dom/availability-grid'
import { writeAttributes } from '@hamur/ui-dom/primitive/attributes'
import { useContent } from '../internals/content'
import { injectDirection } from '../internals/direction'
import { appendNodes } from '../internals/dom'
import { injectFieldContext } from '../internals/fieldContext'
import { injectFormContext } from '../internals/formContext'
import { newKey } from '../internals/ids'
import { injectModel } from '../internals/instanceModel'
import { injectLabelable } from '../internals/labelable'
import { bindSlot, evaluation, instanceOf, injectRoot } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { plain } from '../internals/primitiveForm'
import { lazy } from '../internals/refs'
import { injectSlotElement } from '../internals/slotElement'
import { appendSlotInput, injectSlotInput } from '../internals/slotInput'
import { markAdded, markWrapper } from '../internals/ssr'

interface Owner {
  [member: string]: any
}

const tails = new WeakMap<HTMLElement, () => void>()

/**
 * The Root: the text direction, the callbacks, its Field side through
 * `AvailabilityGridFieldLink`, and the hidden input and the status region as its last children.
 */
export function injectAvailabilityGridRoot(owner: Owner): PartHooks {
  const root = injectRoot(availabilityGridPrimitive, true)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const direction = injectDirection()
  const own = plain(injectFieldContext())
  const field = new Proxy(own, { get: (_, key) => own[key === 'name' ? 'nameProp' : key] })
  const form = injectFormContext()
  const labelable = injectLabelable()
  const scope = labelable.provided ? plain(labelable) : { ...plain(labelable) }
  const value = injectModel(root, (state) => (state as { value: AvailabilityRange[] }).value)
  const input = computed(() => ({
    id: root.id,
    field,
    form,
    labelable: scope,
    scope: undefined,
  }))
  const link = lazy(() => new AvailabilityGridFieldLink(instanceOf(root)))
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
  tails.set(host, () => {
    appendSlotInput(host)
    appendNodes(host, status.element)
  })

  return {
    root,
    ownField: true,
    options: () => ({
      isSlotUnavailable: owner['isSlotUnavailable']?.(),
      getLevel: owner['getLevel']?.(),
      direction: direction(),
    }),
  }
}

export const appendAvailabilityGridTail = (host: HTMLElement) => tails.get(host)?.()

/** A part rendered once per element: a key of its own. */
export function injectAvailabilityGridKeyed(_owner?: Owner): PartHooks {
  const key = newKey()
  return { props: () => ({ key }) }
}

const isContent = (node: ChildNode) =>
  node.nodeType !== 8 && !(node.nodeType === 3 && (node as Text).data.trim() === '')

const buttons = new WeakMap<HTMLElement, () => void>()

/**
 * A header's button, which takes the content the template gave the header, else the text of its
 * day or time.
 */
function injectHeaderButton(
  owner: Owner,
  slot: 'dayButton' | 'timeButton',
  prop: 'day' | 'time',
  read: (state: unknown, options: unknown, value: never) => string,
): PartHooks {
  const root = injectRoot(availabilityGridPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const element = markAdded(inject(Renderer2).createElement('button') as HTMLButtonElement)
  const key = newKey()
  const props = computed(() => ({ [prop]: owner[prop](), key }))
  const evaluated = evaluation(root, slot, props)
  const written = new Map<string, string>()
  effect(() => {
    const attrs = evaluated.attrs()
    untracked(() => writeAttributes(element, attrs, written))
  })
  bindSlot(root, slot, () => element, props, undefined, { presence: false })

  const text = injectModel(root, (state, options) => read(state, options, owner[prop]() as never))
  const node = markAdded(host.ownerDocument.createTextNode(''))
  effect(() => {
    const next = text().value
    untracked(() => {
      if (node.data !== next) node.data = next
    })
  })
  buttons.set(host, () => {
    const content = Array.from(host.childNodes).filter((child) => child !== element)
    for (const child of content) element.appendChild(child)
    if (content.length > 0) markWrapper(element)
    if (!content.some(isContent)) element.appendChild(node)
    appendNodes(host, element)
  })
  return injectAvailabilityGridKeyed()
}

export const appendAvailabilityGridHeaderButton = (host: HTMLElement) => buttons.get(host)?.()

export const injectAvailabilityGridDayHeader = (owner: Owner): PartHooks =>
  injectHeaderButton(owner, 'dayButton', 'day', getAvailabilityGridDayText)

export const injectAvailabilityGridTimeHeader = (owner: Owner): PartHooks =>
  injectHeaderButton(owner, 'timeButton', 'time', getAvailabilityGridTimeText)

/** A LegendItem: its key, and the counts its level covers unless the template gave it content. */
export function injectAvailabilityGridLegendItem(owner: Owner): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const text = injectModel(injectRoot(availabilityGridPrimitive), (state, options) =>
    getAvailabilityGridLevelText(state, options, owner['level']()),
  )
  let managed: boolean | undefined
  useContent(
    host,
    () => text().value,
    () => (managed ??= host.childNodes.length === 0),
  )
  return injectAvailabilityGridKeyed()
}

const layouts = new WeakMap<object, Signal<AvailabilityGridLayout>>()

/** The Grid: its layout, and a `children` function's result as its content. */
export function injectAvailabilityGridGrid(owner: Owner): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const model = injectModel(injectRoot(availabilityGridPrimitive), getAvailabilityGridData)
  const layout = computed(() => model().value)
  layouts.set(owner, layout)
  useContent(
    host,
    () => {
      const children = owner['children']()
      return typeof children === 'function' ? children(layout()) : null
    },
    () => typeof owner['children']() === 'function',
  )
  // The Grid is the control of the Field, which the Root's link registers.
  return { ownField: true }
}

/** The layout of a Grid: `days` and `rows`. */
export const injectAvailabilityGridLayout = (owner: Owner): Signal<AvailabilityGridLayout> =>
  layouts.get(owner)!

const cells = new WeakMap<object, Signal<AvailabilityActiveCell | null>>()

/** ActiveCell: its text unless the template gave it content, or a `children` function's result. */
export function injectAvailabilityGridActiveCell(owner: Owner): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const model = injectModel(injectRoot(availabilityGridPrimitive), getAvailabilityGridActiveCell)
  const cell = computed(() => model().value)
  cells.set(owner, cell)
  let managed: boolean | undefined
  useContent(
    host,
    () => {
      const children = owner['children']()
      return typeof children === 'function' ? children(cell()) : (cell()?.text ?? '')
    },
    () => (managed ??= host.childNodes.length === 0 || typeof owner['children']() === 'function'),
  )
  return {}
}

/** The slot ActiveCell shows, `null` while no slot is hovered or focused. */
export const injectAvailabilityGridActiveCellData = (
  owner: Owner,
): Signal<AvailabilityActiveCell | null> => cells.get(owner)!
