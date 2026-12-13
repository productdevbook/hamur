import type { StageName } from "../../pipeline/stages.ts"
import type { HamurEvent } from "../../server/event.ts"
import type { McpMetadata } from "../../server/mcp/metadata.ts"
import { handlerStep, type HandlerShared, type StepInput } from "./step.ts"

export interface McpMetadataContext {
  baseURL: string
  mcpMetadata: McpMetadata | undefined
  runsStage: (name: StageName, event?: HamurEvent) => boolean
}

export function buildMcpMetadataContext({ baseURL, mcpMetadata, runsStage }: HandlerShared): McpMetadataContext {
  return { baseURL, mcpMetadata, runsStage }
}

export function mcpMetadataStep(
  context: McpMetadataContext,
  { event, url, pass, answersApi }: StepInput,
): Response | undefined {
  const { baseURL, mcpMetadata, runsStage } = context
  // Discovery must reach a client that has no token yet, so no request step may refuse it.
  if (mcpMetadata && !pass && runsStage("serverRoutes", event)) {
    answersApi(true)
    const metadata = mcpMetadata.serve(event, url.pathname, baseURL)
    if (metadata) return metadata
    answersApi(false)
  }
  return undefined
}

export const mcpMetadata = /* @__PURE__ */ handlerStep(buildMcpMetadataContext, mcpMetadataStep)
