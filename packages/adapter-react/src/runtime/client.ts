import { StrictMode, createElement, startTransition, useEffect, type ReactNode } from "react"
import { createRoot, hydrateRoot } from "react-dom/client"
import type { Root, RootOptions } from "react-dom/client"
import { holdPendingParts, reportClientError, setAdapterInstance } from "hamur/adapter"
import type { ClientContext } from "hamur/adapter"
import {
  BOUNDARY_ATTRIBUTE,
  FAILED_BOUNDARY_ATTRIBUTE,
  HELD_DIGEST,
  clientFallbackIds,
  failedStates,
  shownDigests,
  streamedStates,
} from "../boundary.ts"
import { buildElement } from "../context.ts"
import { devHydration, type HydrationWatch } from "./hydration.ts"

export { installKeepAlive } from "../context.ts"

let root: Root | undefined
let starting: Promise<void> | undefined
let hydrating = false
const painting: Array<() => void> = []

export const hydrationCanBeAborted = true

/** A commit shows the newest tree, so it also ends every update rendered before it; an uncaught error ends them all. */
function painted(done?: () => void): void {
  hydrating = false
  const upTo = done ? painting.indexOf(done) : painting.length - 1
  for (const resolve of painting.splice(0, upTo + 1)) resolve()
}

function readStreamedStates(container: Element): void {
  for (const [attribute, states] of [
    [BOUNDARY_ATTRIBUTE, streamedStates],
    [FAILED_BOUNDARY_ATTRIBUTE, failedStates],
  ] as const) {
    for (const script of container.querySelectorAll(`script[${attribute}]`)) {
      for (const [id, state] of Object.entries(JSON.parse(script.textContent ?? "{}"))) states.set(id, state as never)
      script.remove()
    }
  }
}

/** React has unmounted the root after an uncaught error; a recoverable one leaves the page. An error an app boundary caught is logged by React in dev only. */
function rootOptions(ctx: ClientContext, settled?: () => void, watch?: HydrationWatch): RootOptions {
  return {
    ...(import.meta.react?.identifierPrefix === undefined
      ? {}
      : { identifierPrefix: import.meta.react.identifierPrefix }),
    ...(import.meta.dev ? {} : { onCaughtError: () => {} }),
    onUncaughtError: (error) => {
      settled?.()
      painted()
      reportClientError(ctx.app, error, { render: true })
    },
    onRecoverableError: (error, info) => {
      // React reports each Suspense boundary the server could not finish; one inside a boundary that showed the server's error is handled.
      const digest = (error as { digest?: unknown } | null)?.digest
      if (digest === HELD_DIGEST || (typeof digest === "string" && shownDigests.has(digest))) return
      // A mismatch shows in the hydration panel instead of the error overlay; app:error still gets it.
      if (!watch?.failed(error, info.componentStack)) reportError(error)
      reportClientError(ctx.app, error, { render: false })
    },
  }
}

// One child and no useId, so the ids of the tree below match the server's; every render keeps it so the tree is not remounted.
function Committed({ onCommit, children }: { onCommit?: () => void; children?: ReactNode }): ReactNode {
  useEffect(() => onCommit?.(), [onCommit])
  return children
}

const element = (ctx: ClientContext, onCommit?: () => void) => {
  const tree = createElement(Committed, { onCommit }, buildElement(ctx))
  return import.meta.react?.strictMode ? createElement(StrictMode, null, tree) : tree
}

/** What react-dom 19 keeps on each node it hydrates, under `__reactFiber$` and a random key. */
interface Fiber {
  flags: number
  return: Fiber | null
  alternate: Fiber | null
}
// `Placement | Hydrating` of react-dom 19: a tree rendered and not committed yet, up to 300 ms later, whose events React drops.
const UNCOMMITTED = 4098

function fiberOf(node: Node): Fiber | undefined {
  const key = Object.keys(node).find((name) => name.startsWith("__reactFiber$"))
  return key ? (node as unknown as Record<string, Fiber>)[key] : undefined
}

function hydrated(node: Element): boolean {
  let fiber: Fiber | null | undefined = fiberOf(node)
  if (!fiber) return false
  for (; fiber && !fiber.alternate; fiber = fiber.return) if (fiber.flags & UNCOMMITTED) return false
  return true
}

/** The comments that open a boundary React has not hydrated. One in raw HTML or in an island of another library, as Solid writes, has no fiber. */
function dehydrated(container: Element): Node[] {
  const starts: Node[] = []
  const comments = document.createTreeWalker(container, NodeFilter.SHOW_COMMENT)
  while (comments.nextNode()) {
    const comment = comments.currentNode as Comment
    const first = comment.nextElementSibling
    if (/^[$&]/.test(comment.data) && fiberOf(comment) && first && !hydrated(first)) starts.push(comment)
  }
  return starts
}

/** Resolves once the hydrated tree commits, or fails, so `start` ends hydration (`app:mounted`) after the components ran. */
export async function hydrate(ctx: ClientContext): Promise<void> {
  await (starting = setAdapterInstance(ctx.app, null))
  return new Promise((resolve) => {
    hydrating = true
    readStreamedStates(ctx.root)
    holdPendingParts(() => dehydrated(ctx.root))
    for (const id of Array.isArray(ctx.payload.clientFallback) ? ctx.payload.clientFallback : [])
      clientFallbackIds.add(String(id))
    const hydrated = () => {
      hydrating = false
      resolve()
    }
    const options = rootOptions(ctx, hydrated, devHydration.watch?.(ctx.root))
    // React yields to the browser only while it renders a transition.
    startTransition(() => {
      root = hydrateRoot(ctx.root, element(ctx, hydrated), options)
    })
  })
}

export async function mount(ctx: ClientContext): Promise<void> {
  await (starting = setAdapterInstance(ctx.app, null))
  root = createRoot(ctx.root, rootOptions(ctx))
  root.render(element(ctx))
}

/** Resolves once React commits the new tree: a page that suspends without a boundary keeps the old one on screen until then. */
export function update(ctx: ClientContext): Promise<void> {
  if (!root && starting) return starting.then(() => update(ctx))
  if (!root) throw new Error("update() called before hydrate() or mount()")
  const target = root
  return new Promise((resolve) => {
    painting.push(resolve)
    const render = () => target.render(element(ctx, () => painted(resolve)))
    // An update of a higher priority than the hydration would drop the server's HTML.
    if (hydrating) startTransition(render)
    else render()
  })
}
