import type { AppContext } from "./app.ts"

const unread = new WeakMap<AppContext, ParentNode>()

/** At `start`, the root whose `hamur-component[uid]` elements hold the server HTML; read on the first take, so a page without server components never queries it. */
export function readServerHTML(app: AppContext, root: ParentNode): void {
  unread.set(app, root)
}

/** The root `readServerHTML` noted, once. */
export function takeUnread(app: AppContext): ParentNode | undefined {
  const root = unread.get(app)
  unread.delete(app)
  return root
}
