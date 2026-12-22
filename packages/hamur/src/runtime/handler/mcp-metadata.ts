import type { StageName } from "../../pipeline/stages.ts"
import type { HamurEvent } from "../../server/event.ts"
import type { McpMetadata } from "../../server/mcp/metadata.ts"
import type { PlanFacts } from "./facts.ts"
import type { PlanContext } from "./plan.ts"

export interface McpMetadataContext {
  baseURL: string
  mcpMetadata: McpMetadata | undefined
  runsStage: (name: StageName, event?: HamurEvent) => boolean
}

export function buildMcpMetadataContext({ baseURL, mcpMetadata, runsStage }: PlanFacts): McpMetadataContext {
  return { baseURL, mcpMetadata, runsStage }
}

export function mcpMetadataStep(context: McpMetadataContext, ctx: PlanContext): Response | undefined {
  const { event, url } = ctx
  const { baseURL, mcpMetadata, runsStage } = context
  // Discovery must reach a client that has no token yet, so no request step may refuse it.
  if (mcpMetadata && runsStage("serverRoutes", event)) {
    ctx.api = true
    const metadata = mcpMetadata.serve(event, url.pathname, baseURL)
    if (metadata) return metadata
    ctx.api = false
  }
  return undefined
}
