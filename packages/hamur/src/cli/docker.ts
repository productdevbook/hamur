import { join, posix } from "node:path"
import { getPreset } from "../presets/index.ts"
import { lockfileIn } from "./lockfile.ts"
import { CliError } from "./types.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

export type DockerRuntime = "bun" | "node"

/** `bun` and `node` with its host aliases take `--docker`; any other preset fails. */
export function dockerRuntime(preset: string): DockerRuntime {
  const name = getPreset(preset).name
  if (name !== "bun" && name !== "node") throw new CliError("HAMUR_E0071", diagnostic("HAMUR_E0071", {}))
  return name
}

const RUN_IMAGE: Record<DockerRuntime, string> = { bun: "oven/bun:1.5-slim", node: "node:26-slim" }

export interface DockerOptions {
  /** `server.http3` or `HAMUR_HTTP3` at build time. */
  http3?: boolean
  /** `server.https` is set: the server serves TLS whatever the container's environment says. */
  https?: boolean
  /** The lockfile beside `package.json`; Bun installs from another package manager's too. */
  lockfile?: string
  /** `outputDir` from the app root, with `/` separators. */
  outputDir?: string
}

/** The server serves TLS from `server.https`, or from `HAMUR_SSL_KEY` and `HAMUR_SSL_CERT` in the container; the check follows the first. */
export function configuresHttps(https: { key?: string; cert?: string } | undefined): boolean {
  return Boolean(https?.key || https?.cert)
}

/**
 * The run stage has no `curl`; `fetch` answers with a status below 400 or the check exits 1. TLS is certain when `server.https` is
 * set; otherwise the container's environment decides, both `HAMUR_SSL_KEY` and `HAMUR_SSL_CERT` set meaning TLS. The check does not
 * verify the certificate.
 */
export const probe = (runtime: DockerRuntime, https = false) =>
  JSON.stringify([
    runtime,
    "-e",
    `const t=${https ? "true" : "process.env.HAMUR_SSL_KEY&&process.env.HAMUR_SSL_CERT"};` +
      (runtime === "node" ? "if(t)process.env.NODE_TLS_REJECT_UNAUTHORIZED='0';" : "") +
      "fetch((t?'https':'http')+'://127.0.0.1:'+(process.env.PORT||3000)+'/'" +
      (runtime === "bun" ? ",{tls:{rejectUnauthorized:false}}" : "") +
      ").then(r=>process.exit(r.status<400?0:1),()=>process.exit(1))",
  ])

/** `http3` adds the UDP port beside the TCP one; only the bun runtime reads `server.http3`. */
export function dockerfile(
  runtime: DockerRuntime,
  { http3 = false, https = false, lockfile = "bun.lock", outputDir = ".output" }: DockerOptions = {},
): string {
  return `FROM oven/bun:1.5 AS build
WORKDIR /app
COPY package.json ${lockfile}* ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run hamur build --preset ${runtime}

FROM ${RUN_IMAGE[runtime]}
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
COPY --from=build --chown=${runtime}:${runtime} ${posix.join("/app", outputDir)} ./.output
USER ${runtime}
EXPOSE 3000
${http3 && runtime === "bun" ? "EXPOSE 3000/udp\n" : ""}HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD ${probe(runtime, https)}
CMD ["${runtime}", ".output/server/index.mjs"]
`
}

export const dockerignore = (outputDir = ".output") => `node_modules
${outputDir}
.hamur
.git
.env*
Dockerfile
.dockerignore
`

/** Writes `Dockerfile` and `.dockerignore` at `root` when absent and says so when one is already there. */
export async function writeDockerFiles(
  root: string,
  runtime: DockerRuntime,
  out: (line: string) => void,
  options: DockerOptions = {},
): Promise<void> {
  const lockfile = (await lockfileIn(root))?.lockfile
  for (const [name, content] of [
    ["Dockerfile", dockerfile(runtime, { ...options, ...(lockfile ? { lockfile } : {}) })],
    [".dockerignore", dockerignore(options.outputDir)],
  ] as const) {
    const file = Bun.file(join(root, name))
    if (await file.exists()) {
      out(`${name} exists; left as is`)
      continue
    }
    await Bun.write(file, content)
    out(`Wrote ${name}`)
  }
}
