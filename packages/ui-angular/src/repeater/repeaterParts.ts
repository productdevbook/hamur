import {
  DestroyRef,
  ElementRef,
  InjectionToken,
  afterEveryRender,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core'
import type { Provider, Signal } from '@angular/core'
import { getRepeaterLabels, getRepeaterLimitText } from '@hamur/ui-core'
import { fieldsetPrimitive } from '@hamur/ui-core/fieldset'
import {
  getRepeaterInstructions,
  isRepeaterItemRemoved,
  repeaterPrimitive,
  selectRepeaterRows,
} from '@hamur/ui-dom/repeater'
import type { RepeaterApi, RepeaterOptions, RepeaterView } from '@hamur/ui-dom/repeater'
import { injectFieldsetDisabled } from '../fieldset/fieldsetParts'
import { injectDirection } from '../internals/direction'
import { newKey } from '../internals/ids'
import { injectModel } from '../internals/instanceModel'
import { generatedId, injectRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { injectSlotElement } from '../internals/slotElement'
import { injectSsrState } from '../internals/ssr'

interface Owner {
  [member: string]: any
}

interface RepeaterItemContext {
  value: Signal<unknown>
  removed: Signal<boolean>
}

const REPEATER_ITEM = new InjectionToken<RepeaterItemContext>('BaseUiRepeaterItem')

const children = new WeakMap<HTMLElement, () => void>()

/**
 * The instructions, the limit texts and the status region are the Root's last children, and the
 * controller runs after every render.
 */
export function injectRepeaterRoot(owner: Owner): PartHooks {
  const root = injectRoot(repeaterPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const server = injectSsrState().server
  const direction = injectDirection()
  const parentDisabled = injectFieldsetDisabled()
  const api = () => instanceOf(root).api as unknown as RepeaterApi
  const model = injectModel(root, (_, options) => ({
    instructions: getRepeaterInstructions(options as RepeaterOptions),
    atMin: getRepeaterLimitText('atMin', getRepeaterLabels(options.labels), options),
    atMax: getRepeaterLimitText('atMax', getRepeaterLabels(options.labels), options),
  }))
  const texts = (['instructions', 'atMin', 'atMax'] as const).map((slot) => ({
    slot,
    part: injectSlotElement(root, slot, 'span'),
    id: generatedId(root, slot, undefined),
  }))
  const status = injectSlotElement(root, 'status', 'div')

  const layout = () => {
    const nodes = [
      ...texts.filter(({ part }) => part.present()).map(({ part }) => part.element),
      status.element,
    ]
    for (let index = nodes.length - 1; index >= 0; index -= 1) {
      const node = nodes[index]!
      const next = nodes[index + 1] ?? null
      if (node.parentNode !== host || (next && node.nextSibling !== next)) {
        host.insertBefore(node, next)
      }
    }
  }
  let placed = false
  children.set(host, () => {
    placed = true
    layout()
  })

  for (const { slot, part, id } of texts) {
    effect(() => {
      const text = model().value[slot]
      const present = part.present()
      untracked(() => {
        part.element.textContent = text
        if (present) part.element.setAttribute('id', id)
        else part.element.remove()
        if (placed) layout()
      })
    })
    effect((onCleanup) => {
      if (!part.present()) return
      onCleanup(
        untracked(() =>
          instanceOf(root)
            .part(slot as never, {})
            .register(id),
        ),
      )
    })
  }

  if (!server) afterEveryRender(() => api().afterRender())
  inject(DestroyRef).onDestroy(() => children.delete(host))

  return {
    root,
    options: () => ({
      direction: direction(),
      parentDisabled: parentDisabled(),
      createItem: owner.createItem(),
      getItemKey: owner.getItemKey(),
      itemToStringLabel: owner.itemToStringLabel(),
      canMove: owner.canMove(),
    }),
  }
}

export const appendRepeaterChildren = (host: HTMLElement) => children.get(host)?.()

/** The rows the List's template renders an Item for each of. */
export function injectRepeaterRows() {
  const root = injectRoot(repeaterPrimitive)
  const model = injectModel(root, (state, options) => ({
    value: (state as RepeaterView).value,
    removal: (state as RepeaterView).removal,
    name: (options as RepeaterOptions).name,
    getItemKey: (options as RepeaterOptions).getItemKey,
  }))
  return computed(() => {
    void model().value
    return untracked(() => {
      const instance = instanceOf(root)
      return selectRepeaterRows(
        instance.state as unknown as RepeaterView,
        instance.options as unknown as RepeaterOptions,
      )
    })
  })
}

/** `{ add, remove, move, undo }`, as `actionsRef` gives them. */
export function injectRepeaterActions() {
  const root = injectRoot(repeaterPrimitive)
  const controller = () => (instanceOf(root).api as unknown as RepeaterApi).controller
  return {
    add: (item?: unknown, index?: number) => controller().add(item, index),
    remove: (key: string | number) => controller().remove(key),
    move: (key: string | number, to: number) => controller().move(key, to),
    undo: () => controller().undo(),
  }
}

/** The Item's value for its buttons, and a disabled Fieldset for the fields of a removed row. */
export const provideRepeaterItem: Provider[] = [
  { provide: REPEATER_ITEM, useFactory: () => ({}) as RepeaterItemContext },
  {
    provide: tokenOf(fieldsetPrimitive),
    useFactory: () => {
      const item = inject(REPEATER_ITEM)
      const parentDisabled = injectFieldsetDisabled(true)
      const options = computed(() => ({
        disabled: Boolean(item.removed?.()),
        parentDisabled: parentDisabled(),
      }))
      return { options }
    },
  },
]

export function injectRepeaterItem(owner: Owner): PartHooks {
  const root = injectRoot(repeaterPrimitive)
  const key = newKey()
  const model = injectModel(root, (state) => ({
    value: (state as RepeaterView).value,
    removal: (state as RepeaterView).removal,
  }))
  Object.assign(inject(REPEATER_ITEM), {
    value: computed(() => owner.value()),
    removed: computed(() => {
      const item = owner.value()
      const { value, removal } = model().value
      return untracked(() =>
        isRepeaterItemRemoved(
          { value, removal } as unknown as RepeaterView,
          instanceOf(root).options as unknown as RepeaterOptions,
          item,
        ),
      )
    }),
  } satisfies RepeaterItemContext)
  return { root, props: () => ({ key }) }
}

/** A Remove, Handle or MoveButton: the Item's value, or none outside one. */
export function injectRepeaterItemPart(owner: Owner): PartHooks {
  const root = injectRoot(repeaterPrimitive)
  const item = inject(REPEATER_ITEM, { optional: true })
  const key = newKey()
  return {
    root,
    props: (authored = {}) => ({
      key,
      item: item?.value(),
      inItem: item != null,
      'aria-label': owner.ariaLabel?.() ?? authored['aria-label'],
      'aria-labelledby': owner.ariaLabelledBy?.() ?? authored['aria-labelledby'],
    }),
  }
}
