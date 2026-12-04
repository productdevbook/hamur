import type { HeadEntry } from "hamur/app"
import { setAdapterInstance } from "hamur/adapter"
import type { ClientContext } from "hamur/adapter"
import { renderTree } from "./render.ts"

let entries: HeadEntry[] = []

async function paint(ctx: ClientContext): Promise<void> {
  await setAdapterInstance(ctx.app, null)
  for (const entry of entries) entry.dispose()
  entries = []
  ctx.setRootHTML(renderTree(ctx, entries))
  ctx.head.apply()
}

export const hydrate = paint
export const mount = paint
export const update = paint
