import { join } from "node:path"
import type { HamurContext } from "../build/context.ts"
import { buildLogger } from "../log/index.ts"
import { rateLimitInMemory } from "./access-rules.ts"

/** Lambda cannot serve `.output/public`; the build says where the files go and that counting limits are per instance. */
export async function finalizeAwsLambda(hamur: HamurContext): Promise<void> {
  await rateLimitInMemory(hamur, "aws-lambda")
  buildLogger("hamur").info(
    `aws-lambda: ${join(hamur.options.outputDir, "public")} is not served by the function; upload it to S3 or put it behind CloudFront, and zip ${join(hamur.options.outputDir, "server")} as the function`,
  )
}
