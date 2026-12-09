import { inject, untracked } from '@angular/core'
import type { InjectionToken, OutputEmitterRef, Provider } from '@angular/core'
import type { CompositeMapEntry, CompositeOrientation } from '@hamur/ui-core'
import { compositePrimitive, guessCompositeIndex } from '@hamur/ui-dom/composite'
import type { CompositeApi } from '@hamur/ui-dom/composite'
import { rovingCompositeList } from '@hamur/ui-dom/roving-focus'
import { COMPOSITE_LIST, COMPOSITE_ROOT, rovingSignalRoot } from '../internals/composite'
import { injectDirection } from '../internals/direction'
import { injectOptimistic } from '../internals/optimistic'
import { injectRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'

const apiOf = (root: Root) => instanceOf(root).api as unknown as CompositeApi

const provide = <T>(token: InjectionToken<T>, make: (api: CompositeApi) => T): Provider => ({
  provide: token,
  useFactory: () => make(apiOf(inject(tokenOf(compositePrimitive)))),
})

/** The list and the root the Items, and the parts that join the nearest composite, read. */
export const provideCompositeList = provide(COMPOSITE_LIST, (api) =>
  rovingCompositeList(api.roving),
)
export const provideCompositeContext = provide(COMPOSITE_ROOT, (api) =>
  rovingSignalRoot(api.roving),
)

interface RootOwner {
  orientation(): CompositeOrientation | undefined
  onLoop(): ((event: KeyboardEvent, prevIndex: number, nextIndex: number) => number) | undefined
  mapChange: OutputEmitterRef<Map<Element, CompositeMapEntry<any>>>
  [name: string]: any
}

/**
 * The group binds after its Items and takes the direction; a controlled tab stop starts the next
 * key from the index the last one set; `onLoop` is an input, not an output.
 */
export function injectCompositeRoot(owner: RootOwner): PartHooks {
  const root = injectRoot(compositePrimitive)
  const direction = injectDirection()
  const optimistic = injectOptimistic(root, owner, 'highlightedIndex', 'index')
  return {
    root,
    late: true,
    options: () => ({
      ...optimistic(),
      orientation: owner.orientation() ?? 'both',
      onLoop: owner.onLoop(),
      onMapChange: (map: Map<Element, CompositeMapEntry<any>>) => owner.mapChange.emit(map),
    }),
    props() {
      const rtl = direction() === 'rtl'
      untracked(() => apiOf(root).setRtl(rtl))
      return {}
    },
  }
}

/** An Item is keyed, replaces the template's `tabindex` (`replaced`) and guesses its index from the order it is first evaluated in. */
export function injectCompositeItem(owner: { index(): number | undefined }): PartHooks {
  const root = injectRoot(compositePrimitive)
  const key = Symbol('composite-item')
  return {
    root,
    replaced: ['tabindex'],
    props: () => ({
      key,
      guess: owner.index() === undefined ? guessCompositeIndex(instanceOf(root), key) : undefined,
    }),
  }
}
