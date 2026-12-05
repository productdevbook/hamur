import { join } from "node:path"
import { getPreset } from "../presets/index.ts"
import { CliError } from "./types.ts"

export type DockerRuntime = "bun" | "node"

/** `bun` and `node` with its host aliases take `--docker`; any other preset fails. */
export function dockerRuntime(preset: string): DockerRuntime {
  const name = getPreset(preset).name
  if (name !== "bun" && name !== "node") throw new CliError("HAMUR_E0071", "--docker needs the bun or node preset")
  return name
}

const RUN_IMAGE: Record<DockerRuntime, string> = { bun: "oven/bun:1.4-slim", node: "node:24-slim" }

/** The run stage has no `curl`; `fetch` answers with a status below 400 or the check exits 1. */
const probe = (runtime: DockerRuntime) =>
  JSON.stringify([
    runtime,
    "-e",
    "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/').then(r=>process.exit(r.status<400?0:1),()=>process.exit(1))",
  ])

/** `http3` adds the UDP port beside the TCP one; only the bun runtime reads `server.http3`. */
export function dockerfile(runtime: DockerRuntime, http3 = false): string {
  return `FROM oven/bun:1.4 AS build
WORKDIR /app
COPY package.json bun.lock* ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run hamur build --preset ${runtime}

FROM ${RUN_IMAGE[runtime]}
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
COPY --from=build --chown=${runtime}:${runtime} /app/.output ./.output
USER ${runtime}
EXPOSE 3000
${http3 && runtime === "bun" ? "EXPOSE 3000/udp\n" : ""}HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD ${probe(runtime)}
CMD ["${runtime}", ".output/server/index.mjs"]
`
}

export const DOCKERIGNORE = `node_modules
.output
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
  http3 = false,
): Promise<void> {
  for (const [name, content] of [
    ["Dockerfile", dockerfile(runtime, http3)],
    [".dockerignore", DOCKERIGNORE],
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
