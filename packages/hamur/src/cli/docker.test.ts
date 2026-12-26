import { describe, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createDevCertificate } from "../dev/cert.ts"
import {
  configuresHttps,
  dockerignore,
  dockerfile,
  dockerRuntime,
  probe,
  writeDockerFiles,
  type DockerRuntime,
} from "./docker.ts"

describe("dockerRuntime", () => {
  test("bun, node and the host aliases of node qualify", () => {
    expect(dockerRuntime("bun")).toBe("bun")
    expect(dockerRuntime("node")).toBe("node")
    expect(dockerRuntime("cloud-run")).toBe("node")
    expect(dockerRuntime("heroku")).toBe("node")
  })

  test("any other preset fails", () => {
    for (const preset of ["static", "cloudflare", "vercel", "node-middleware", "bun-compile"]) {
      expect(() => dockerRuntime(preset), preset).toThrow("--docker needs the bun or node preset")
    }
  })
})

describe("dockerfile", () => {
  test("bun runs on oven/bun:1.5-slim", () => {
    const text = dockerfile("bun")
    expect(text).toContain("FROM oven/bun:1.5 AS build")
    expect(text).toContain("RUN bun install --frozen-lockfile")
    expect(text).toContain("RUN bun run hamur build --preset bun")
    expect(text).toContain("\nFROM oven/bun:1.5-slim\n")
    expect(text).toContain("COPY --from=build --chown=bun:bun /app/.output ./.output\nUSER bun\n")
    expect(text).toContain("ENV PORT=3000")
    expect(text).toContain("EXPOSE 3000")
    expect(text).toContain('CMD ["bun","-e","const t=process.env.HAMUR_SSL_KEY')
    expect(text).toContain('CMD ["bun", ".output/server/index.mjs"]')
    expect(text).not.toContain("curl")
  })

  test("server.http3 exposes the UDP port too, on bun only", () => {
    expect(dockerfile("bun", { http3: true })).toContain("EXPOSE 3000\nEXPOSE 3000/udp\n")
    expect(dockerfile("bun")).not.toContain("/udp")
    expect(dockerfile("node", { http3: true })).not.toContain("/udp")
  })

  test("node runs on node:26-slim and copies no node_modules besides .output", () => {
    const text = dockerfile("node")
    expect(text).toContain("RUN bun run hamur build --preset node")
    expect(text).toContain("\nFROM node:26-slim\n")
    expect(text).toContain('CMD ["node","-e","const t=process.env.HAMUR_SSL_KEY')
    expect(text).toContain('CMD ["node", ".output/server/index.mjs"]')
    expect(text).toContain("COPY --from=build --chown=node:node /app/.output ./.output\nUSER node\n")
    expect(text).not.toContain("oven/bun:1.5-slim")
    expect(text.split("\nFROM node:26-slim\n")[1]).not.toContain("node_modules")
  })

  test(".dockerignore lists the folders and files an image must not take", () => {
    const lines = dockerignore().split("\n")
    for (const line of ["node_modules", ".output", ".git", ".env*"]) expect(lines).toContain(line)
  })
})

describe("HEALTHCHECK", () => {
  const command = (runtime: DockerRuntime): string[] => JSON.parse(probe(runtime))
  const runtimes: Array<[DockerRuntime, string | null]> = [
    ["bun", process.execPath],
    ["node", Bun.which("node")],
  ]

  test("the exec-form command is the Dockerfile's HEALTHCHECK and reads the container's environment", () => {
    for (const runtime of ["bun", "node"] as const) {
      expect(dockerfile(runtime)).toContain(
        `HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD ${probe(runtime)}\n`,
      )
      const [, flag, script] = command(runtime)
      expect(flag).toBe("-e")
      expect(script).toContain("process.env.HAMUR_SSL_KEY&&process.env.HAMUR_SSL_CERT")
      expect(script).toContain("'https'")
      expect(script).toContain("'http'")
    }
    expect(command("bun")[2]).toContain("tls:{rejectUnauthorized:false}")
    expect(command("node")[2]).toContain("NODE_TLS_REJECT_UNAUTHORIZED")
  })

  test("server.https makes the probe request https whatever the container's environment says", () => {
    for (const runtime of ["bun", "node"] as const) {
      const script = JSON.parse(probe(runtime, true))[2] as string
      expect(script).toContain("const t=true;")
      expect(script).not.toContain("HAMUR_SSL")
      expect(dockerfile(runtime, { https: true })).toContain(`CMD ${probe(runtime, true)}\n`)
      expect(dockerfile(runtime)).toContain(`CMD ${probe(runtime)}\n`)
    }
  })

  test("configuresHttps follows what resolveHttps reads from the config", () => {
    expect(configuresHttps(undefined)).toBe(false)
    expect(configuresHttps({})).toBe(false)
    expect(configuresHttps({ key: "k", cert: "c" })).toBe(true)
    expect(configuresHttps({ key: "k" })).toBe(true)
  })

  for (const [runtime, binary] of runtimes) {
    test.skipIf(binary === null)(
      `the ${runtime} probe of a server.https build passes over TLS with no environment`,
      async () => {
        const { key, cert } = await createDevCertificate(["localhost", "127.0.0.1"], new Date())
        const tls = Bun.serve({ port: 0, hostname: "127.0.0.1", tls: { key, cert }, fetch: () => new Response("ok") })
        try {
          const [, ...args] = JSON.parse(probe(runtime, true)) as string[]
          const proc = Bun.spawn([binary!, ...args], {
            env: { ...process.env, PORT: String(tls.port), HAMUR_SSL_KEY: "", HAMUR_SSL_CERT: "" },
            stdout: "ignore",
            stderr: "ignore",
          })
          expect(await proc.exited).toBe(0)
        } finally {
          await tls.stop(true)
        }
      },
    )

    test.skipIf(binary === null)(
      `the ${runtime} probe passes over plain HTTP and over a self-signed TLS server, and fails on a 500`,
      async () => {
        const { key, cert } = await createDevCertificate(["localhost", "127.0.0.1"], new Date())
        const check = async (port: number, env: Record<string, string>) => {
          const [, ...args] = command(runtime)
          const proc = Bun.spawn([binary!, ...args], {
            env: { ...process.env, PORT: String(port), HAMUR_SSL_KEY: "", HAMUR_SSL_CERT: "", ...env },
            stdout: "ignore",
            stderr: "ignore",
          })
          return proc.exited
        }
        const plain = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response("ok") })
        const tls = Bun.serve({ port: 0, hostname: "127.0.0.1", tls: { key, cert }, fetch: () => new Response("ok") })
        const broken = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response("no", { status: 500 }) })
        try {
          expect(await check(plain.port!, {})).toBe(0)
          expect(await check(tls.port!, { HAMUR_SSL_KEY: "k", HAMUR_SSL_CERT: "c" })).toBe(0)
          expect(await check(tls.port!, {})).toBe(1)
          expect(await check(plain.port!, { HAMUR_SSL_KEY: "k", HAMUR_SSL_CERT: "c" })).toBe(1)
          expect(await check(broken.port!, {})).toBe(1)
        } finally {
          await Promise.all([plain.stop(true), tls.stop(true), broken.stop(true)])
        }
      },
    )
  }
})

test("the build stage copies the lockfile beside package.json, whichever package manager wrote it", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-docker-"))
  const copied = async () => {
    await rm(join(root, "Dockerfile"), { force: true })
    await writeDockerFiles(root, "bun", () => {})
    return /^COPY package\.json (.+) \.\/$/m.exec(await Bun.file(join(root, "Dockerfile")).text())?.[1]
  }
  try {
    expect(await copied()).toBe("bun.lock*")
    for (const lockfile of ["package-lock.json", "yarn.lock", "pnpm-lock.yaml", "bun.lockb", "bun.lock"]) {
      await Bun.write(join(root, lockfile), "")
      expect(await copied()).toBe(`${lockfile}*`)
    }
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test("an outputDir of its own is what the run stage copies and the ignore file lists", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-docker-"))
  try {
    await writeDockerFiles(root, "bun", () => {}, { outputDir: "build/dist" })
    expect(await Bun.file(join(root, "Dockerfile")).text()).toContain(
      "COPY --from=build --chown=bun:bun /app/build/dist ./.output\n",
    )
    expect((await Bun.file(join(root, ".dockerignore")).text()).split("\n")).toContain("build/dist")
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test("writeDockerFiles writes once and leaves existing files", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-docker-"))
  try {
    const first: string[] = []
    await writeDockerFiles(root, "node", (line) => first.push(line))
    expect(first).toEqual(["Wrote Dockerfile", "Wrote .dockerignore"])
    expect(await Bun.file(join(root, "Dockerfile")).text()).toBe(dockerfile("node"))
    await Bun.write(join(root, "Dockerfile"), "FROM scratch\n")
    const second: string[] = []
    await writeDockerFiles(root, "bun", (line) => second.push(line))
    expect(second).toEqual(["Dockerfile exists; left as is", ".dockerignore exists; left as is"])
    expect(await Bun.file(join(root, "Dockerfile")).text()).toBe("FROM scratch\n")
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
