import { describe, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { DOCKERIGNORE, dockerfile, dockerRuntime, writeDockerFiles } from "./docker.ts"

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
  test("bun runs on oven/bun:1.4-slim", () => {
    const text = dockerfile("bun")
    expect(text).toContain("FROM oven/bun:1.4 AS build")
    expect(text).toContain("RUN bun install --frozen-lockfile")
    expect(text).toContain("RUN bun run hamur build --preset bun")
    expect(text).toContain("\nFROM oven/bun:1.4-slim\n")
    expect(text).toContain("COPY --from=build --chown=bun:bun /app/.output ./.output\nUSER bun\n")
    expect(text).toContain("ENV PORT=3000")
    expect(text).toContain("EXPOSE 3000")
    expect(text).toContain('CMD ["bun","-e","fetch(')
    expect(text).toContain('CMD ["bun", ".output/server/index.mjs"]')
    expect(text).not.toContain("curl")
  })

  test("server.http3 exposes the UDP port too, on bun only", () => {
    expect(dockerfile("bun", true)).toContain("EXPOSE 3000\nEXPOSE 3000/udp\n")
    expect(dockerfile("bun")).not.toContain("/udp")
    expect(dockerfile("node", true)).not.toContain("/udp")
  })

  test("node runs on node:24-slim and copies no node_modules besides .output", () => {
    const text = dockerfile("node")
    expect(text).toContain("RUN bun run hamur build --preset node")
    expect(text).toContain("\nFROM node:24-slim\n")
    expect(text).toContain('CMD ["node","-e","fetch(')
    expect(text).toContain('CMD ["node", ".output/server/index.mjs"]')
    expect(text).toContain("COPY --from=build --chown=node:node /app/.output ./.output\nUSER node\n")
    expect(text).not.toContain("oven/bun:1.4-slim")
    expect(text.split("\nFROM node:24-slim\n")[1]).not.toContain("node_modules")
  })

  test(".dockerignore lists the folders and files an image must not take", () => {
    const lines = DOCKERIGNORE.split("\n")
    for (const line of ["node_modules", ".output", ".git", ".env*"]) expect(lines).toContain(line)
  })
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
