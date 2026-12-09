import { afterAll, expect, test } from "bun:test"
import { join } from "node:path"
import { dockerfile } from "../packages/hamur/src/cli/docker.ts"
import { createDevCertificate } from "../packages/hamur/src/dev/cert.ts"
import { buildFixture, freePort } from "./utils/app.ts"
import { dockerPath } from "./utils/docker.ts"

const docker = dockerPath
const BUILD_COPY = /COPY --from=build (--chown=\w+:\w+ )\/app\/\.output \.\/\.output/
const containers: string[] = []

afterAll(async () => {
  for (const name of containers)
    await Bun.spawn([docker!, "rm", "-f", name], { stdout: "ignore", stderr: "ignore" }).exited
})

async function run(args: string[]): Promise<string> {
  const proc = Bun.spawn([docker!, ...args], { stdout: "pipe", stderr: "pipe" })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  if (code !== 0) throw new Error(`docker ${args.join(" ")} exited ${code}:\n${stdout}${stderr}`)
  return stdout.trim()
}

if (!docker) console.log("no Docker daemon answers; skipping the image test")

// The build stage installs `hamur` from the registry, which a checkout cannot do; the run stage is what the image ships, so the
// fixture is built here and its .output replaces the build stage's copy.
for (const runtime of ["bun", "node"] as const) {
  test.skipIf(!docker)(
    `the ${runtime} image answers 200 and passes its HEALTHCHECK (skipped without a Docker daemon)`,
    async () => {
      const fixture = await buildFixture("basic-react", { preset: runtime })
      try {
        const text = dockerfile(runtime)
        expect(text).toMatch(BUILD_COPY)
        const runStage = text.slice(text.indexOf("\nFROM ", 1) + 1).replace(BUILD_COPY, "COPY $1.output ./.output")
        await Bun.write(join(fixture.root, "Dockerfile"), runStage)
        const tag = `hamur-docker-test-${runtime}-${process.pid}`
        await run(["build", "-t", tag, fixture.root])
        const port = await freePort()
        const name = `${tag}-run`
        containers.push(name)
        await run(["run", "-d", "--name", name, "-p", `127.0.0.1:${port}:3000`, tag])
        let status = 0
        for (const end = Date.now() + 30_000; Date.now() < end && status !== 200; await Bun.sleep(200)) {
          status = await fetch(`http://127.0.0.1:${port}/`).then(
            (response) => response.status,
            () => 0,
          )
        }
        expect(status).toBe(200)
        let health = ""
        for (const end = Date.now() + 60_000; Date.now() < end && health !== "healthy"; await Bun.sleep(1000)) {
          health = await run(["inspect", "--format", "{{.State.Health.Status}}", name])
        }
        expect(health).toBe("healthy")
        await run(["rmi", "-f", tag])
      } finally {
        await fixture.close()
      }
    },
    180_000,
  )
}

test.skipIf(!docker)(
  "the bun image with HAMUR_HTTP3 and a self-signed pair answers over TLS, exposes 3000/udp and is healthy (skipped without a Docker daemon)",
  async () => {
    const fixture = await buildFixture("basic-react", { preset: "bun" })
    try {
      const text = dockerfile("bun", true)
      const runStage = text.slice(text.indexOf("\nFROM ", 1) + 1).replace(BUILD_COPY, "COPY $1.output ./.output")
      await Bun.write(join(fixture.root, "Dockerfile"), runStage)
      const tag = `hamur-docker-test-tls-${process.pid}`
      await run(["build", "-t", tag, fixture.root])
      const { key, cert } = await createDevCertificate(["localhost", "127.0.0.1"], new Date())
      const port = await freePort()
      const name = `${tag}-run`
      containers.push(name)
      await run([
        ...["run", "-d", "--name", name],
        ...["-e", `HAMUR_SSL_KEY=${key}`, "-e", `HAMUR_SSL_CERT=${cert}`, "-e", "HAMUR_HTTP3=1"],
        ...["-p", `127.0.0.1:${port}:3000`, "-p", `127.0.0.1:${port}:3000/udp`, tag],
      ])
      expect(await run(["inspect", "--format", "{{json .Config.ExposedPorts}}", name])).toContain("3000/udp")
      let status = 0
      for (const end = Date.now() + 30_000; Date.now() < end && status !== 200; await Bun.sleep(200)) {
        status = await fetch(`https://127.0.0.1:${port}/`, { tls: { rejectUnauthorized: false } }).then(
          (response) => response.status,
          () => 0,
        )
      }
      expect(status).toBe(200)
      let health = ""
      for (const end = Date.now() + 60_000; Date.now() < end && health !== "healthy"; await Bun.sleep(1000)) {
        health = await run(["inspect", "--format", "{{.State.Health.Status}}", name])
      }
      expect(health).toBe("healthy")
      await run(["rmi", "-f", tag])
    } finally {
      await fixture.close()
    }
  },
  180_000,
)
