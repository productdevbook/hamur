import { expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { join } from "node:path"
import { barrelNames } from "../../hamur/src/build/barrel-names.ts"

/** The modules of Hamur's core that a client build with `name` of the package's request functions holds. */
async function coreOf(name: string): Promise<string[]> {
  const dir = await mkdtemp(join(import.meta.dir, "../.inject-app-"))
  try {
    await Bun.write(join(dir, "entry.ts"), `import { ${name} } from "../src/request.ts"\nconsole.log(${name})\n`)
    const output = await Bun.build({
      entrypoints: [join(dir, "entry.ts")],
      target: "browser",
      external: ["@angular/*", "rxjs"],
      plugins: [barrelNames().imports],
      metafile: true,
    })
    return Object.keys(output.metafile!.inputs).flatMap((input) => /hamur\/src\/(.+)$/.exec(input)?.[1] ?? [])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

test("injectApp and injectRuntimeHook bring every part of the app with them", async () => {
  for (const name of ["injectApp", "injectRuntimeHook"])
    expect(await coreOf(name)).toEqual(
      expect.arrayContaining(["app/whole-app.ts", "app/head.ts", "app/async-data.ts", "app/location.ts"]),
    )
})
