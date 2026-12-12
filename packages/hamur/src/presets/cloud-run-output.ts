import { buildLogger } from "../log/index.ts"

/** Cloud Run is the node build; the log names the host and the Docker hint. */
export async function finalizeCloudRun(): Promise<void> {
  const log = buildLogger("hamur")
  log.info("Building for node, host cloud-run")
  log.info("Cloud Run runs a container: `hamur build --docker` writes a Dockerfile for this node build")
}
