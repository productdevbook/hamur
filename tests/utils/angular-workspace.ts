import { cp, mkdir, readFile, rename, symlink, writeFile } from "node:fs/promises"
import { join } from "node:path"

const REPO = join(import.meta.dir, "../..")

/** The folder beside a fixture copy that `angularWorkspace` moves its layer and its Angular package to. */
export const workspaceOf = (root: string): string => `${root}-workspace`

/**
 * Makes a copy of `tests/fixtures/islands-angular-layer` a workspace: its `examples` layer moves beside the app, and a copy of
 * `packages/ui-angular` sits there too, linked by the app as `@hamur/ui-angular`. The package is copied, not linked, so its files
 * resolve the app's Angular and not the package's own development copy, as in a workspace that installs one Angular. The fixture's
 * own `fields` package, which has a `tsconfig.json` with options other than the app's, moves there as `fields-package`.
 */
export async function angularWorkspace(root: string): Promise<void> {
  const workspace = workspaceOf(root)
  const modules = join(root, "node_modules")
  await mkdir(workspace, { recursive: true })
  await rename(join(root, "examples"), join(workspace, "examples"))
  const config = join(root, "hamur.config.ts")
  await writeFile(
    config,
    (await readFile(config, "utf8")).replace(
      '"./examples/hamur.config.ts"',
      JSON.stringify(join(workspace, "examples/hamur.config.ts")),
    ),
  )
  await rename(join(root, "fields"), join(workspace, "fields"))
  await symlink(join(workspace, "fields"), join(modules, "fields-package"))
  await symlink(modules, join(workspace, "node_modules"))
  const ui = join(REPO, "packages/ui-angular")
  await cp(join(ui, "src"), join(workspace, "ui-angular/src"), { recursive: true })
  await cp(join(ui, "package.json"), join(workspace, "ui-angular/package.json"))
  await symlink(join(workspace, "ui-angular"), join(modules, "@hamur/ui-angular"))
  for (const name of ["ui-core", "ui-dom", "ui-utils"])
    await symlink(join(REPO, "packages", name), join(modules, "@hamur", name))
  await mkdir(join(modules, "@floating-ui"), { recursive: true })
  for (const name of ["dom", "utils"])
    await symlink(join(ui, "node_modules/@floating-ui", name), join(modules, "@floating-ui", name))
}
