import { DiagnosticError, addTemplate, hasModule, type HamurContext } from "hamur/kit"
import { HAMUR_E5107 } from "hamur/diagnostics/auth/HAMUR_E5107"
import type { ResolvedAuthOptions } from "../types.ts"
import { moduleEntry } from "./module-entry.ts"
import { serverImports } from "./single-use.ts"

/** What `sendAuthLink` reads, with `@hamur/mail` behind it when the app has the module, and the build check of its import. */
export function setupEmail(options: ResolvedAuthOptions, hamur: HamurContext): void {
  let mail: string | undefined
  hamur.hooks.hook("modules:done", () => {
    if (!hasModule("@hamur/mail")) return
    mail = moduleEntry(hamur, "mail", "@hamur/mail/server")
  })
  addTemplate({
    filename: "auth/email",
    getContents: (ctx, module) =>
      [
        `export const email = ${JSON.stringify(options.email)};`,
        `export const siteUrl = ${JSON.stringify(ctx.options.site.url ?? null)};`,
        ...(mail === undefined
          ? ["export const templates = [];", "export const loadMail = undefined;"]
          : [
              `export { templates } from "#hamur/mail/config";`,
              `export const loadMail = () => import(${JSON.stringify(module.importPath(mail))});`,
            ]),
        "",
      ].join("\n"),
  })
  hamur.hooks.hook("build:before", () => {
    if (mail === undefined && serverImports(hamur)("sendAuthLink")) throw new DiagnosticError(HAMUR_E5107, {})
  })
}
