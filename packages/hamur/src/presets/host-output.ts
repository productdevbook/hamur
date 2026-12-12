import { buildLogger } from "../log/index.ts"

/** A host alias is the node build; the log names the host and, where the host reads a file or command, the line to add. */
export function finalizeHost(host: string, hint?: string): () => Promise<void> {
  return async () => {
    const log = buildLogger("hamur")
    log.info(`Building for node, host ${host}`)
    if (hint) log.info(hint)
  }
}
