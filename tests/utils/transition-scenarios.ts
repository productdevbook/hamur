import {
  resolveTransition,
  startSwap,
  type PageTransition,
  type TransitionLevel,
} from "../../packages/hamur/src/app/transition.ts"
import {
  leavingFrom,
  SWAP_BASE,
  targetsFromList,
  targetsFromRecords,
  type Leaving,
} from "../../packages/hamur/src/app/swap-targets.ts"
import { FakeMutationObserver, type FakeDom, type FakeElement } from "./fake-dom.ts"

/** The trees an adapter renders: a page, another page, a layout around the first page, another layout, and two pages that render text only. */
export type TreeName = "a" | "b" | "layout-1" | "layout-2" | "text-a" | "text-b"

export interface Hooks {
  dom: FakeDom
  mount(tree: TreeName): void | Promise<void>
  update(tree: TreeName): void | Promise<void>
  /** Only an adapter that exports `transitionTargets`: its targets for the context of `tree`, read from `dom.root`. */
  targets?(tree: TreeName, level: TransitionLevel): Element[]
}

export interface Shown {
  tag: string
  text: string
  ghost: boolean
  hidden: boolean
  classes: string[]
}

export interface Outcome {
  ran: boolean
  none?: true
  leave?: Shown[]
  enter?: Shown[]
  done: Shown[]
}

export interface Scenarios {
  page: Outcome
  off: Outcome
  layout: Outcome
  none: Outcome
}

const APP: { pageTransition: PageTransition; layoutTransition: PageTransition } = {
  pageTransition: { name: "page", mode: "out-in", duration: 20 },
  layoutTransition: { name: "layout", mode: "out-in", duration: 20 },
}

const shown = (root: FakeElement): Shown[] =>
  root.children
    .map((element) => ({
      tag: element.localName,
      text: element.textContent,
      ghost: element.attrs.has("data-hamur-ghost"),
      hidden: element.attrs.has("hidden"),
      classes: [...element.classes].sort(),
    }))
    .sort((one, other) => Number(other.ghost) - Number(one.ghost))

/** The steps of the navigator's commit for one update: `from` unobserved, then `to` with the records (or the adapter's targets) read, then the swap by `app` and `meta`. */
async function swapTo(
  hooks: Hooks,
  from: TreeName,
  to: TreeName,
  level: TransitionLevel,
  meta: { pageTransition?: unknown; layoutTransition?: unknown },
): Promise<Outcome> {
  await hooks.update(from)
  const transition = resolveTransition(APP, meta, level)
  const { root } = hooks.dom
  let before: Leaving[] | undefined
  let watcher: FakeMutationObserver | undefined
  if (hooks.targets) before = leavingFrom(hooks.targets(to, level))
  else {
    watcher = new FakeMutationObserver()
    watcher.observe(root)
  }
  await hooks.update(to)
  const targets = before
    ? targetsFromList(before, hooks.targets!(to, level))
    : targetsFromRecords(watcher!.takeRecords() as unknown as MutationRecord[])
  watcher?.disconnect()
  if (!transition) return { ran: false, done: shown(root) }
  if (!targets.leaving.length && !targets.entering.length) return { ran: false, none: true, done: shown(root) }
  const swap = startSwap(transition, targets, SWAP_BASE)
  const leave = shown(root)
  await swap.left
  swap.enter()
  const enter = shown(root)
  await swap.entered
  return { ran: true, leave, enter, done: shown(root) }
}

/** What an adapter's `update` shows: a page swap, a page swap turned off by `meta`, a layout swap, and an update that adds and removes no element. */
export async function runScenarios(hooks: Hooks): Promise<Scenarios> {
  await hooks.mount("a")
  return {
    page: await swapTo(hooks, "a", "b", "page", {}),
    off: await swapTo(hooks, "b", "a", "page", { pageTransition: false }),
    layout: await swapTo(hooks, "layout-1", "layout-2", "layout", {}),
    none: await swapTo(hooks, "text-a", "text-b", "page", {}),
  }
}

const element = (tag: string, text: string, extra: Partial<Shown> = {}): Shown => ({
  tag,
  text,
  ghost: false,
  hidden: false,
  classes: [],
  ...extra,
})

export const EXPECTED_SCENARIOS: Scenarios = {
  page: {
    ran: true,
    leave: [
      element("div", "A", { ghost: true, classes: ["page-leave-active", "page-leave-from"] }),
      element("div", "B", { hidden: true }),
    ],
    enter: [element("div", "B", { classes: ["page-enter-active", "page-enter-from"] })],
    done: [element("div", "B")],
  },
  off: { ran: false, done: [element("div", "A")] },
  layout: {
    ran: true,
    leave: [
      element("section", "A", { ghost: true, classes: ["layout-leave-active", "layout-leave-from"] }),
      element("main", "A", { hidden: true }),
    ],
    enter: [element("main", "A", { classes: ["layout-enter-active", "layout-enter-from"] })],
    done: [element("main", "A")],
  },
  none: { ran: false, none: true, done: [] },
}
