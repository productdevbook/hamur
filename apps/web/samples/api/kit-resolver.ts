import { createResolver } from "hamur/kit"
import type { Resolver } from "hamur/kit"

const resolver: Resolver = createResolver(import.meta.url)

export const handler = resolver.resolve("./runtime/handler.ts")
export const entry = resolver.resolvePath("hamur")
