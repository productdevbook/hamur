import { existsSync, readFileSync } from "node:fs"
import { resolve } from "node:path"
import { DiagnosticError, hasModule } from "hamur/kit"
import { HAMUR_E7204 } from "../diagnostics/HAMUR_E7204.ts"
import { HAMUR_E7205 } from "../diagnostics/HAMUR_E7205.ts"

/** The build error of an app that says nowhere who is buying: no `@hamur/auth` and no usable file in `polar.customer`. */
export function checkCustomer(customer: string | undefined, rootDir: string): void {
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
