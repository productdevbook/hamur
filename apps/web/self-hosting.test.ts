import { expect, test } from "bun:test"
import { join } from "node:path"
import { dockerfile } from "../../packages/hamur/src/cli/docker.ts"

const samples = join(import.meta.dir, "samples/self-hosting")

test.each(["bun", "node"] as const)(
  "the %s Dockerfile is the generated one probing the health endpoint",
  async (runtime) => {
    const generated = dockerfile(runtime).replace("+'/')", "+'/_hamur/health')")
    expect(generated).toContain("/_hamur/health")
    expect(await Bun.file(join(samples, `${runtime}.Dockerfile`)).text()).toBe(generated)
  },
)

test("both Dockerfiles copy only .output into the run stage", async () => {
  for (const runtime of ["bun", "node"]) {
    const text = await Bun.file(join(samples, `${runtime}.Dockerfile`)).text()
    expect(text.match(/^COPY --from=build .*$/gm)).toEqual([
      `COPY --from=build --chown=${runtime}:${runtime} /app/.output ./.output`,
    ])
  }
})
