import type { MigrationRow, MigrationSource } from "./types.ts"

export interface ModuleReplacement {
  /** An npm package name; a scope without a slash (`@fontsource`) is every package of it (`@fontsource/inter`). */
  package: string
  /** The `name` of a `kind: "module"` entry of `FIRST_PARTY_MODULES` (`src/cli/modules.ts`). */
  module: string
  /** The source whose framework the package needs. Only that source's report lists the row, and says the move replaces it. */
  bound?: MigrationSource["id"]
  /** What the module's page covers for this package: one sentence without a full stop, written from that page. */
  note: string
}

const AUTH =
  "`@hamur/auth` has sessions, OAuth, passwords, passkeys, emailed links and two-factor sign-in; check that its page covers each feature the app uses"
const PWA =
  '`@hamur/pwa` writes the manifest and the install and update prompts; precaching is `serviceWorker: { generate: "precache" }`'
const I18N =
  "`@hamur/i18n` routes and translates with an ICU MessageFormat subset, one message file per locale and none per component"
const MAIL = "Resend, Postmark, SendGrid and Mailgun are transports of `@hamur/mail`"

const replacements = (
  module: string,
  note: string,
  packages: Array<string | { package: string; bound: MigrationSource["id"] }>,
): ModuleReplacement[] =>
  packages.map((entry) =>
    typeof entry === "string"
      ? { package: entry, module, note }
      : { package: entry.package, module, note, bound: entry.bound },
  )

const next = (name: string) => ({ package: name, bound: "next" as const })

/** The packages from outside a framework that a first-party module replaces; `hamur module replaces` and every migration report read this list. */
export const MODULE_REPLACEMENTS: readonly ModuleReplacement[] = [
  ...replacements("auth", AUTH, [next("next-auth"), "@auth/core", "better-auth", "lucia", "iron-session", "passport"]),
  ...replacements("auth", "passkeys are in `@hamur/auth`", ["@simplewebauthn/server"]),
  ...replacements("auth", "two-factor sign-in with an authenticator app is in `@hamur/auth`", ["otplib"]),
  ...replacements("mail", "SMTP is a transport of `@hamur/mail`", ["nodemailer"]),
  ...replacements("mail", MAIL, ["resend", "postmark", "@sendgrid/mail", "mailgun.js"]),
  ...replacements("pwa", "`sendPush` of `@hamur/pwa` signs and sends web push", ["web-push"]),
  ...replacements("pwa", PWA, [
    "vite-plugin-pwa",
    "workbox-build",
    next("next-pwa"),
    next("@ducanh2912/next-pwa"),
    next("@serwist/next"),
  ]),
  ...replacements("i18n", I18N, [
    next("next-intl"),
    "i18next",
    "react-i18next",
    "vue-i18n",
    "react-intl",
    "@lingui/core",
    "@formatjs/intl",
  ]),
  ...replacements(
    "seo",
    "`@hamur/seo` writes the sitemap, `robots.txt` and structured data, and the tags are `useSeoMeta`",
    [next("next-seo"), next("next-sitemap")],
  ),
  ...replacements("seo", "`@hamur/seo` writes `sitemap.xml`", ["sitemap"]),
  ...replacements(
    "og-image",
    "`@hamur/og-image` draws a link-preview image from a template in `app/og/` and writes the tags",
    ["@vercel/og", "satori"],
  ),
  ...replacements("fonts", "`@hamur/fonts` writes the `@font-face` rules and serves the files from your origin", [
    "@fontsource",
    "@fontsource-variable",
  ]),
  ...replacements(
    "icon",
    "`Icon` of `@hamur/icon` draws an icon by name from the `@iconify-json/*` collections the app installs",
    ["@iconify/react", "@iconify/vue", "@iconify/svelte", "unplugin-icons"],
  ),
  ...replacements("scripts", "`@hamur/scripts` loads analytics, maps and embeds as registry scripts with a trigger", [
    next("@next/third-parties"),
  ]),
  ...replacements(
    "content",
    "`@hamur/content` turns folders of Markdown and data files into collections with a schema and queries",
    ["contentlayer", "contentlayer2", "velite", "@content-collections/core"],
  ),
  ...replacements("blob", "the `s3` driver of `@hamur/blob` puts, gets, lists, deletes and presigns objects", [
    "@aws-sdk/client-s3",
  ]),
]

const isScope = (name: string): boolean => name.startsWith("@") && !name.includes("/")

/** The entry of the list that names `name`, an npm package: its own entry, or the entry of its scope. */
export function replacementOf(name: string): ModuleReplacement | undefined {
  return MODULE_REPLACEMENTS.find(
    (entry) => entry.package === name || (isScope(entry.package) && name.startsWith(`${entry.package}/`)),
  )
}

/** The rows of the list for one source: the packages bound to no source, and the ones bound to it. */
export function moduleRows(source: MigrationSource): MigrationRow[] {
  return MODULE_REPLACEMENTS.filter((entry) => entry.bound === undefined || entry.bound === source.id).map(
    (entry): MigrationRow => ({
      match: { kind: "dependency", name: entry.package, below: true },
      hamur: `\`@hamur/${entry.module}\``,
      status: "manual",
      note:
        entry.bound === undefined
          ? `${entry.note}; it runs without ${source.name}, so keep it until the move is done and run hamur module replaces`
          : `${entry.note}; it needs ${source.name}, so replace it in the part that moves its feature`,
    }),
  )
}
