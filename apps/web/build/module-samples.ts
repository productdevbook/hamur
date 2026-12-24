import { join } from "node:path"
import type { ModulePage } from "../lib/article.ts"
import { appFile } from "../lib/app-file.ts"
import type { CodeFile } from "../lib/code.ts"

/** The files of `samples/` that the steps at the top of a module's page show; `file#name` is the imports and that export. A step without a file is left out. */
export const MODULE_SAMPLES: Record<string, { configure?: string; use?: string }> = {
  alpine: { use: "alpine/html/counter.ts" },
  auth: { configure: "recipes/auth-config.ts", use: "auth/user-session.tsx" },
  blob: { configure: "data/blob-config.ts", use: "data/blob-use.ts" },
  cms: {},
  content: { configure: "content/hamur-config.ts", use: "content/react/page.tsx" },
  css: { use: "styling/card.scss" },
  db: { configure: "data/database-config.ts", use: "data/database-query.ts#listTodos" },
  devtools: { configure: "devtools/config.ts" },
  fonts: { configure: "fonts/config.ts", use: "fonts/main.css" },
  i18n: { configure: "i18n/config-prefix.ts", use: "i18n/react/page.tsx" },
  icon: { use: "icon/html/nav.ts" },
  image: { configure: "image/config.ts", use: "image/react/hero.tsx" },
  mail: { configure: "platform/mail-resend.ts", use: "mail/server/sign-up.ts" },
  notifications: {
    configure: "platform/notifications-first.ts",
    use: "mail/server/notifications/invoice-paid.ts",
  },
  "og-image": { configure: "og-image/config.ts", use: "og-image/post-template.ts" },
  polar: { configure: "polar/start/hamur.config.ts", use: "polar/server/shop.ts" },
  pwa: { configure: "pwa/config/pwa-config.ts", use: "pwa/react/update-prompt.tsx" },
  scripts: { configure: "scripts/registry/google-analytics.ts", use: "scripts/react/registry.tsx" },
  seo: { configure: "seo/site-config.ts", use: "seo/sitemap-source.ts" },
  tailwind: { use: "styling/apps/tailwind/app/styles/tailwind.css" },
  "test-utils": { use: "testing/react/test/counter.test.ts" },
  "vite-compat": { configure: "vite-compat/config.ts" },
}

async function sample(root: string, module: string, named: string): Promise<CodeFile> {
  const [path, name] = named.split("#") as [string, string?]
  const file = Bun.file(join(root, "samples", path))
  if (!(await file.exists()))
    throw new Error(`The page of @hamur/${module} shows samples/${path}, which does not exist`)
  const text = (await file.text()).trimEnd()
  const shown = appFile(path, text)
  const [imports, ...parts] = text.split("\n\n")
  const part = name && parts.find((part) => part.startsWith(`export const ${name} =`))
  if (name && !part)
    throw new Error(`The page of @hamur/${module} shows ${name} of samples/${path}, which has no such export`)
  return {
    ...(shown ? { name: shown } : {}),
    language: path.slice(path.lastIndexOf(".") + 1),
    code: part ? `${imports}\n\n${part}` : text,
  }
}

/** The code of the steps "Configure" and "Use" of a module's page. */
export async function moduleSteps(module: string, root: string): Promise<Pick<ModulePage, "configure" | "use">> {
  const named = MODULE_SAMPLES[module]
  if (!named) throw new Error(`@hamur/${module} has no entry in build/module-samples.ts`)
  return {
    ...(named.configure ? { configure: await sample(root, module, named.configure) } : {}),
    ...(named.use ? { use: await sample(root, module, named.use) } : {}),
  }
}
