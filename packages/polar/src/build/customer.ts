import { existsSync, readFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { addTemplate, DiagnosticError, hasModule, useInstalledModules, type HamurContext } from "hamur/kit"
import { HAMUR_E7204 } from "../diagnostics/HAMUR_E7204.ts"
import { HAMUR_E7205 } from "../diagnostics/HAMUR_E7205.ts"

/** The build error of an app that says nowhere who is buying: no `@hamur/auth` and no usable file in `polar.customer`. */
function checkCustomer(customer: string | undefined, rootDir: string): void {
  if (customer === undefined) {
    if (!hasModule("@hamur/auth")) throw new DiagnosticError(HAMUR_E7204, {})
    return
  }
  const file = resolve(rootDir, customer)
  const refused = (problem: string) => new DiagnosticError(HAMUR_E7205, { file: JSON.stringify(customer), problem })
  if (!existsSync(file)) throw refused("does not exist")
  const { exports } = new Bun.Transpiler({ loader: file.endsWith("x") ? "tsx" : "ts" }).scan(readFileSync(file, "utf8"))
  if (!exports.includes("default")) throw refused("does not default-export a function")
}

/** Checks who pays, and adds `#hamur/polar/customer`, through which the server asks it: the file of `polar.customer`, or the session. */
export function setupCustomer(customer: string | undefined, hamur: HamurContext): void {
  const { rootDir } = hamur.options
  checkCustomer(customer, rootDir)
  let auth: string | undefined
  hamur.hooks.hook("modules:done", () => {
    if (customer !== undefined) return
    const file = useInstalledModules().find(({ name }) => name === "auth")?.file
    auth = Bun.resolveSync("@hamur/auth/server", file === undefined ? rootDir : dirname(file))
  })
  addTemplate({
    filename: "polar/customer",
    server: true,
    getContents: (_hamur, module) => {
      const load = (file: string) => `(await import(${JSON.stringify(module.importPath(file))}))`
      const customerFile =
        customer === undefined ? "undefined" : `async (event) => ${load(resolve(rootDir, customer))}.default(event)`
      const sessionUser =
        auth === undefined ? "undefined" : `async (event) => (await ${load(auth)}.getUserSession(event)).user`
      return `export const customerFile = ${customerFile};\nexport const sessionUser = ${sessionUser};\n`
    },
  })
}
