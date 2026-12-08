import { NoHydration, createComponent, getOwner, runWithOwner, untrack, useContext } from "solid-js"
import type { Element as SolidElement } from "solid-js"
import { createOwner } from "solid-js/internal"
import { escape, resolveSSRNode } from "@solidjs/web"
import { AppContext } from "../context.ts"
import { DiagnosticError } from "hamur/adapter"

/** Where the server `Portal` writes: one entry per target selector (`#teleports`, `body`), in render order. */
export type TeleportSink = Record<string, string>

class Mount {
  constructor(readonly selector: string) {}
}

const mountDocument = {
  body: new Mount("body"),
  getElementById: (id: string) => new Mount(`#${id}`),
  querySelector: (selector: string) => new Mount(selector),
}

/** The selector a `mount` getter names: it reads `document`, which the server does not have, so it sees a stand-in for this one synchronous read. */
function targetOf(mount: () => unknown): string {
  const saved = Object.getOwnPropertyDescriptor(globalThis, "document")
  Object.defineProperty(globalThis, "document", { value: mountDocument, configurable: true, writable: true })
  try {
    const value = mount()
    return value instanceof Mount ? value.selector : "body"
  } catch {
    return "body"
  } finally {
    if (saved) Object.defineProperty(globalThis, "document", saved)
    else delete (globalThis as { document?: unknown }).document
  }
}

/**
 * The server `Portal`: @solidjs/web's renders nothing. Like the client's `Portal`, it takes one child owner of
 * the owner it renders in, so the hydration keys after it are the client's; its children render inside that owner with
 * no hydration keys, as the client builds a portal after hydration, and land in a `div` that the client entry removes
 * before it hydrates; the client `Portal` then creates its own.
 */
export function Portal(props: { mount?: unknown; children?: SolidElement }): string {
  const state = useContext(AppContext)
  const sink = state ? untrack(state).teleports : undefined
  if (!getOwner()) return ""
  return runWithOwner(createOwner(), () => {
    if (!sink) return ""
    const target = targetOf(() => props.mount)
    const node = resolveSSRNode(
      escape(
        createComponent(NoHydration, {
          get children() {
            return props.children
          },
        }),
      ),
    ) as { t: string[]; h: unknown[] }
    if (node.h.length)
      throw new DiagnosticError(
        "HAMUR_E4304",
        "A Portal's children render synchronously on the server: put what they wait for in a Loading boundary inside the Portal's own component",
      )
    sink[target] = `${sink[target] ?? ""}<div data-hamur-portal>${node.t[0]}</div>`
    return ""
  })
}
