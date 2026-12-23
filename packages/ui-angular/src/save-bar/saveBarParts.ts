import { afterNextRender, effect, signal, untracked } from '@angular/core'
import { STICKY_CSS } from '@hamur/ui-core'
import type {
  SaveBarActionEventDetails,
  SaveBarActions,
  SaveBarDirtyChangeEventDetails,
  SaveBarSaveEventDetails,
} from '@hamur/ui-core'
import { saveBarPrimitive } from '@hamur/ui-dom/save-bar'
import { injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { toRef } from '../internals/refs'
import type { RefInput } from '../internals/refs'
import { injectSsrState } from '../internals/ssr'
import { injectLayerStyle } from '../sticky/stickyParts'

interface Owner {
  actionsRef(): RefInput<SaveBarActions>
  onActionError(): ((error: unknown, details: SaveBarSaveEventDetails) => void) | undefined
  readonly discard: { emit(details: SaveBarActionEventDetails): void }
  readonly dirtyChange: {
    emit(change: { dirty: boolean; details: SaveBarDirtyChangeEventDetails }): void
  }
}

export function injectSaveBarActions(): SaveBarActions {
  const root = injectRoot(saveBarPrimitive)
  const api = () => instanceOf(root).api as unknown as SaveBarActions
  return {
    save: () => api().save(),
    discard: () => api().discard(),
    check: () => api().check(),
    commit: (form) => api().commit(form),
    isDirty: () => api().isDirty(),
  }
}

export function injectSaveBarRoot(owner: Owner): PartHooks {
  const root = injectRoot(saveBarPrimitive)
  const ssr = injectSsrState()
  const actions = injectSaveBarActions()
  const hydrating = signal(ssr.server || untracked(ssr.hydrating))
  // The forms are read in a microtask after the parts bind, which a hydration delays.
  afterNextRender(() => {
    if (untracked(hydrating)) setTimeout(() => hydrating.set(false))
  })
  effect(() => {
    toRef(owner.actionsRef() as never)?.set(actions)
  })
  const onDiscard = (details: SaveBarActionEventDetails) => owner.discard.emit(details)
  const onDirtyChange = (dirty: boolean, details: SaveBarDirtyChangeEventDetails) =>
    owner.dirtyChange.emit({ dirty, details })
  return {
    root,
    options: () => ({
      hydrating: hydrating(),
      // Unset, so that the error reaches the page.
      onActionError: owner.onActionError(),
      onDiscard,
      onDirtyChange,
    }),
  }
}

export function injectSaveBarBar(_owner?: object): PartHooks {
  return injectLayerStyle(STICKY_CSS)
}
