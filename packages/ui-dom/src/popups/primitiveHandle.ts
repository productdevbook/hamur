import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { BasePopupHandle } from './popupHandle'
import { PopupTriggerMap } from './popupTriggerMap'

/** What a handle reads of the root it is attached to: the runtime's store and open change. */
export interface PrimitiveHandleStore {
  readonly context: { readonly triggerElements: PopupTriggerMap }
  readonly state: Record<string, unknown>
  readonly instance: AnyInstance | null
  setOpen(open: boolean, details: any): void
  select(key: 'open'): boolean
  set(key: string, value: unknown): void
  subscribe(listener: () => void): () => void
}

type Runtime = {
  readonly store: {
    readonly context: any
    readonly state: any
    set(key: string, value: unknown): void
    subscribe(listener: () => void): () => void
  }
  setOpen(open: boolean, details: any): void
}

const detachedStore = (): PrimitiveHandleStore => ({
  context: { triggerElements: new PopupTriggerMap() },
  state: {},
  instance: null,
  setOpen() {},
  select: () => false,
  set() {},
  subscribe: () => () => {},
})

/**
 * The handle of a popup primitive: a root attaches its instance, and detached triggers render
 * with the attached instance (01 · Popup layer, the `popup` capability).
 */
export class PrimitiveHandle extends BasePopupHandle<PrimitiveHandleStore, PrimitiveHandleStore> {
  constructor(componentName: string) {
    super(detachedStore(), componentName)
  }

  /** Attaches a root's instance; returns the detach. */
  attach(instance: AnyInstance) {
    const runtime = () => instance.api as Runtime
    return this.attachStore({
      get context() {
        return runtime().store.context
      },
      get state() {
        return runtime().store.state
      },
      instance,
      setOpen: (open, details) => runtime().setOpen(open, details),
      select: () => Boolean((instance.state as { open?: boolean }).open),
      set: (key, value) => runtime().store.set(key, value),
      subscribe: (listener) => runtime().store.subscribe(listener),
    })
  }

  /**
   * Registers a detached trigger's element under its id while it is mounted; returns the release.
   * A renderer calls it for each trigger given this handle, so an open by id in the commit a root
   * attaches finds a trigger that has not bound to that root yet.
   */
  registerTrigger(id: string, element: Element) {
    this.mounted.set(id, element)
    return () => {
      if (this.mounted.get(id) === element) this.mounted.delete(id)
    }
  }

  private readonly mounted = new Map<string, Element>()

  protected override mountedTrigger(triggerId: string) {
    return this.mounted.get(triggerId)
  }

  /** The attached root's instance, which detached triggers render with. */
  get instance() {
    return this.store.instance
  }
}
