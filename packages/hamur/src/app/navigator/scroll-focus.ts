import type { ResolvedRoute } from "../../adapter/types.ts"
import { logClient } from "../client-log.ts"
import type { NavigatorOptions } from "./index.ts"
import {
  containerElement,
  createScrollStore,
  hashScroll,
  loadScroll,
  persistScroll as writeScroll,
  readContainers,
  restoredPosition,
  restoreContainers,
  scrollAction,
  type ScrollAction,
  type ScrollInput,
  type ScrollPosition,
} from "../scroll.ts"
import type { NavigatorState } from "./state.ts"

/** What scrolling reads of `createNavigator`'s closure: `key`, `rendered` and `unpainted` on the navigator state. */
export interface ScrollFocusState {
  readonly dom: boolean
  readonly navigation: NavigatorOptions["navigation"]
  readonly scrollBehavior: NavigatorOptions["scrollBehavior"]
  readonly state: NavigatorState
  devWarn(key: string, message: string): void
}

export function createScrollFocus(context: ScrollFocusState) {
  const { dom, navigation, scrollBehavior, devWarn, state } = context
  const scrolls = createScrollStore()
  if (dom) loadScroll(scrolls)
  const pathKeyed = navigation?.scrollKey === "path"

  /** Where a position is kept: the history entry, or the page's pathname under `scrollKey: "path"`. */
  function scrollSlot(pathname: string): string {
    return pathKeyed ? pathname : state.key
  }

  function scrollSnapshot(): ScrollPosition {
    return { x: scrollX, y: scrollY, containers: readContainers(globalThis.document) }
  }

  function saveScroll(): void {
    if (dom) scrolls.save(scrollSlot(state.rendered.split("?")[0]!), scrollSnapshot())
  }

  /** Keeps the position on screen and writes the store for the next document of the tab. */
  function persistScroll(): void {
    if (!dom) return
    if (!state.unpainted) saveScroll()
    writeScroll(scrolls)
  }

  function applyScroll(action: ScrollAction, staying: boolean): void {
    if (!dom || action.type === "none") return
    const behavior = action.behavior ?? "instant"
    if (action.type === "position") {
      scrollTo({ left: action.x, top: action.y, behavior })
      return restoreContainers(globalThis.document, action.containers, { behavior })
    }
    if (action.type === "hash") {
      const target = hashScroll(document, action.id, staying)
      if (target === "none") return
      if (target !== "top")
        return action.behavior ? target.scrollIntoView({ behavior: action.behavior }) : target.scrollIntoView()
    }
    if (action.type === "top" && action.container !== undefined) {
      const element = containerElement(globalThis.document, action.container)
      if (element) return element.scrollTo({ top: 0, left: 0, behavior })
      devWarn(
        `scrollContainer:${action.container}`,
        `scrollBehavior: no element has data-hamur-scroll-restore="${action.container}"`,
      )
    }
    scrollTo({ top: 0, left: 0, behavior })
  }

  /** The scroll of a navigation from `from` to `to`, by `scrollBehavior` when `app/router.options.ts` sets one; a promise only when it returned one, whose answer is dropped once `live()` is false. */
  function scrollFor(
    to: ResolvedRoute,
    from: ResolvedRoute,
    input: ScrollInput,
    live: () => boolean,
  ): Promise<void> | undefined {
    const full: ScrollInput = { ...input, to, from, pathKey: pathKeyed, report: devWarn }
    const staying = to.fullPath.split("#", 1)[0] === from.fullPath.split("#", 1)[0]
    if (!scrollBehavior) return void applyScroll(scrollAction(full), staying)
    if (!input.popstate && input.scroll === false) return
    if (dom) restoreContainers(globalThis.document, restoredPosition(full)?.containers)
    let action: ScrollAction | Promise<ScrollAction>
    try {
      action = scrollBehavior(to, from, input.saved)
    } catch (error) {
      return void logClient("error", error)
    }
    if (typeof (action as Promise<ScrollAction>).then !== "function")
      return void applyScroll(action as ScrollAction, staying)
    return Promise.resolve(action).then(
      (answer) => void (live() && applyScroll(answer, staying)),
      (error) => logClient("error", error),
    )
  }

  let scrollFrame = 0
  const onScroll = () => {
    if (scrollFrame) return
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0
      if (!state.unpainted) saveScroll()
    })
  }

  return { scrolls, pathKeyed, scrollSlot, saveScroll, persistScroll, scrollFor, onScroll }
}
