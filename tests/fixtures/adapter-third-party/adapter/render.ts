import type { HeadEntry, HeadInput } from "hamur/app"
import type { ClientContext, RenderContext, RenderTree, ResolvedRoute } from "hamur/adapter"

export interface DomProps extends Record<string, unknown> {
  children: string
  data: unknown
  route: ResolvedRoute
  error?: RenderTree["error"]
  useHead(input: HeadInput): void
}

export type DomComponent = (props: DomProps) => string

export function renderTree(ctx: RenderContext | ClientContext, entries: HeadEntry[] = []): string {
  const data = (ctx.payload as { data?: Record<string, unknown> }).data ?? {}
  const level = (index: number): string => {
    const entry = ctx.tree.components[index]
    if (!entry) return ""
    const output = (entry.component as DomComponent)({
      ...entry.props,
      children: level(index + 1),
      data: data[entry.id] ?? null,
      route: ctx.route,
      ...(ctx.tree.error ? { error: ctx.tree.error } : {}),
      useHead: (input) => void entries.push(ctx.head.push(input)),
    })
    if (typeof output !== "string") throw new TypeError(`"${entry.id}" must return a string`)
    return output
  }
  return level(0)
}
