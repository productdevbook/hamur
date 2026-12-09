import type { Behavior } from './primitive'

/** A keyboard event as a renderer hands it over: native, or a wrapper with `nativeEvent`. */
export interface RovingKeyboardEvent {
  key: string
  shiftKey: boolean
  target?: EventTarget | null
  nativeEvent?: Event | undefined
  getModifierState(key: string): boolean
  preventDefault(): void
  stopPropagation(): void
}

/** A focus event as a renderer hands it over: native, or a wrapper with `nativeEvent`. */
export interface RovingFocusEvent {
  target?: EventTarget | null
  nativeEvent?: Event | undefined
}

/** What an item registers with its group. */
export interface RovingFocusItem<Metadata = unknown> {
  /** Published in `map` with the item's index; replacing it publishes the map again. */
  metadata?: Metadata | undefined
  /** The item's typeahead label; its text when `undefined`. */
  label?: string | null | undefined
  /** The item's fixed index, when it differs from the DOM order. */
  index?: number | undefined
  /** Called with whether the item holds the group's tab stop, each time that changes. */
  onTabStopChange?: ((tabStop: boolean) => void) | undefined
  /**
   * Whether a component inside another item registered it (a Toggle a Toolbar.Button renders):
   * its metadata is published only while it is alone on its element.
   */
  nested?: boolean | undefined
}

/**
 * A roving tab stop (WAI-ARIA APG, "Managing focus within components using a roving tabindex"),
 * with no framework: the group's element and its items register, each item learns whether it holds
 * the tab stop, and the group's element routes its keys, focus, pointer and blur events here.
 */
export interface RovingFocus<Metadata = unknown> {
  /** The index of the item that holds the tab stop. */
  readonly highlightedIndex: number
  /** The registered items in order (DOM order unless an item fixed its index). */
  readonly elements: ReadonlyArray<HTMLElement | null>
  /** The registered items' metadata by element, with each one's index. */
  readonly map: ReadonlyMap<Element, { index: number } & Metadata>
  /** The group's element: the keys it receives move the stop. Returns the detach. */
  attachRoot(element: HTMLElement): () => void
  /** Registers an item, or updates its registration; returns the unregister. */
  register(element: HTMLElement, item?: RovingFocusItem<Metadata>): () => void
  /** The item's index, `-1` before the registrations are flushed. */
  indexOf(element: Element): number
  /** Calls `listener` after the highlighted index or the map changed; returns the stop. */
  subscribe(listener: () => void): () => void
  /** Moves the tab stop (reason `none`). */
  highlight(index: number, scrollIntoView?: boolean): void
  /** Moves the tab stop to an item (reason `none`). */
  highlightElement(element: Element): void
  /** Applies the registrations not applied yet: before the group is attached, they wait for it. */
  flush(): void
  /**
   * Reads the params again: a controlled `highlightedIndex` or the `disabledIndices` that
   * changed, which the owner reports here.
   */
  sync(): void
  /** The group's element's handlers. */
  onKeyDown(event: RovingKeyboardEvent): void
  onFocus(event: RovingFocusEvent): void
  onPointerDown(event: { target?: EventTarget | null }): void
  onBlur(event: { relatedTarget?: EventTarget | null }): void
  /** A key from outside the group's element (a detached menu's). */
  relayKeyDown(event: RovingKeyboardEvent): void
  /** An item's focus (`focus-in`) and pointer move (the hover). */
  onItemFocus(element: Element, event?: RovingFocusEvent): void
  onItemHover(element: Element): void
  dispose(): void
}

/** What `rovingFocusItem` adds to a primitive's api. */
export interface RovingFocusItemApi {
  /** Registers the item's element with its group while it has one; returns the detach. */
  attachRovingItem(element: HTMLElement): () => void
}

export interface RovingFocusItemConfig<St = any, Op = any> {
  /** The slot that is the item. Defaults to `root`. */
  readonly slot?: string | undefined
  /** The engine of the item's group, `undefined` outside one. */
  readonly roving: (state: St, options: Op) => RovingFocus | undefined
  /** The metadata the item registers (`map`); registered again when what it reads changes. */
  readonly metadata?: ((state: St, options: Op) => unknown) | undefined
  /** Whether the item joins a group other than its own parent's (`RovingFocusItem.nested`). */
  readonly nested?: ((state: St, options: Op) => boolean) | undefined
}

/**
 * An item's side of a roving focus (rule 6): its element registers with the group the state names,
 * `tabStop` holds whether it has the group's tab stop, and its focus and pointer move reach the
 * group. The item's `tabindex` is its own slot's (a pressable's `tabStop`).
 */
export function rovingFocusItem<St = any, Op = any>(
  config: RovingFocusItemConfig<St, Op>,
): Behavior<{}, { tabStop: boolean }, RovingFocusItemApi> {
  return {
    name: 'rovingFocusItem',
    state: () => ({ tabStop: false }),
    api: (context) => ({
      attachRovingItem(element) {
        const { instance } = context
        let current: [RovingFocus | undefined, unknown, boolean] | undefined
        let unregister: (() => void) | undefined
        const stop = instance.watch((tracker) => {
          const { state, options } = instance.view(tracker) as { state: St; options: Op }
          const roving = config.roving(state, options)
          const metadata = config.metadata?.(state, options)
          const nested = Boolean(config.nested?.(state, options))
          if (
            current &&
            current[0] === roving &&
            Object.is(current[1], metadata) &&
            current[2] === nested
          )
            return
          current = [roving, metadata, nested]
          unregister?.()
          unregister = roving?.register(element, {
            metadata,
            nested,
            onTabStopChange: (tabStop) => context.set('tabStop', tabStop),
          })
          if (!roving) context.set('tabStop', false)
        })
        return () => {
          stop()
          unregister?.()
        }
      },
    }),
    slots: {
      [config.slot ?? 'root']: {
        on: {
          focus(event: FocusEvent, part: any) {
            config.roving(part.state, part.options)?.onItemFocus(part.el, event)
          },
          mousemove(_: MouseEvent, part: any) {
            config.roving(part.state, part.options)?.onItemHover(part.el)
          },
        },
        bind: (el: Element, part: any) =>
          (part.api as RovingFocusItemApi).attachRovingItem(el as HTMLElement),
      },
    },
  }
}
