import { diagnostic } from "../shared/diagnostics/index.ts"
import { ScanError } from "./pages.ts"

const OLD_FILE = /^.+\.(load|server|shared|client)\.(?:ts|mts|js|mjs|tsx|jsx)$/

/**
 * `x.load.ts`, `x.server.ts`, `x.shared.ts` and `x.client.ts` under `app/pages` or `app/layouts` fail, each with what replaces it;
 * `owner` is what such a file stands beside, `shown` gives its path in the message.
 */
export function oldFileError(
  rel: string,
  owner: "page" | "layout",
  shown: (rel: string) => string,
): ScanError | undefined {
  const kind = OLD_FILE.exec(rel)?.[1]
  if (!kind) return undefined
  const at = shown(rel)
  if (kind === "load") {
    const next = rel.endsWith("x") ? "Write them by hand and delete the file" : "Run: hamur upgrade --fix"
    return new ScanError("HAMUR_E1507", diagnostic("HAMUR_E1507", { owner, next }), { at })
  }
  if (kind === "server") return new ScanError("HAMUR_E1067", diagnostic("HAMUR_E1067", { owner }), { at })
  if (kind === "client") return new ScanError("HAMUR_E1068", diagnostic("HAMUR_E1068", {}), { at })
  return new ScanError("HAMUR_E1069", diagnostic("HAMUR_E1069", {}), { at })
}
