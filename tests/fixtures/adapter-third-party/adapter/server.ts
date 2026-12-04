import { setAdapterInstance } from "hamur/adapter"
import type { RenderContext, RenderResult } from "hamur/adapter"
import { renderTree } from "./render.ts"

export async function render(ctx: RenderContext): Promise<RenderResult> {
  await setAdapterInstance(ctx.app, null)
  return { body: renderTree(ctx) }
}
