import { join } from "node:path"
import type { HamurContext } from "../build/context.ts"
import { buildLogger } from "../log/index.ts"
import { rateLimitInMemory } from "./access-rules.ts"

/** Lambda@Edge cannot serve `.output/public`; the build says where the files go and what the function needs. */
export async function finalizeLambdaEdge(hamur: HamurContext): Promise<void> {
  await rateLimitInMemory(hamur, "lambda-edge")
  buildLogger("hamur").info(
    `lambda-edge: ${join(hamur.options.outputDir, "public")} is not served by the function; put it on the origin (S3 or a custom origin), and zip ${join(hamur.options.outputDir, "server")} as a function in us-east-1, published as a numbered version and attached to an origin-request trigger`,
  )
}
