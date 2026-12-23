import type { AppChoice, UiChoice } from "./choices.ts"
import {
  BUN,
  DIFFERS,
  HOSTS,
  NODE,
  RAW_URL,
  SERVER_URL,
  SKILL,
  UI_URL,
  docsOf,
  frameworkOf,
  guideUrl,
  libraryOf,
  type Framework,
  type Library,
} from "./frameworks.ts"

const NEVER = [
  "git stash, git reset, git clean, a forced checkout, a push, a deploy",
  "a migration or a seed on a database with real data",
  "delete or overwrite a file git does not track, such as .env",
  "delete old code: it waits in old/ until I say yes",
  "swap a package for a Hamur module on the way. What runs only inside the old framework or Vite is no swap: replace it, and tell me. Tailwind 4 needs @hamur/tailwind (styling.md) and tailwindcss 4.3.5 or newer: without them the build is green and the CSS is not compiled",
  "turn a check green with `any`, `@ts-ignore` or a deleted test",
  "import a value from server/ into app/ or shared/, or return more from a handler than the page shows. Anyone can call a handler, so check the user in it",
]

function screens(framework: Framework, choice: AppChoice): string {
  if (framework.ui) return `- UI library: ${framework.ui}`
  const id = framework.library ?? choice.screens
  if (id) {
    const { name, adapter } = libraryOf(id)
    return `- UI library: ${name}, so the adapter is ${adapter}.`
  }
  return framework.mixed
    ? "- UI library: the one most components use, .astro files not counted. Name it to me before you install its adapter."
    : "- UI library: read it from the code. If Hamur has no adapter for it, stop and ask me."
}

function host({ host: id }: AppChoice): string {
  if (!id)
    return "- Host: read it from the repository, and set `preset` in hamur.config.ts to it: without it the build is a Bun server. Ask me only if nothing there says it."
  if (id === "static") return "- Host: static files. The build is `bunx hamur generate`."
  const name = HOSTS.find((entry) => entry.id === id)!.name
  return `- Host: ${name}. The build is \`bunx hamur build --preset ${id}\`.`
}

const setup = (
  { codemod, leaves, guide, install = "Install hamur and its adapter, and commit." }: Framework,
  from: string,
) =>
  codemod
    ? [
        `3. Set up on a new branch. ${install} Then the codemod, before you write any file:`,
        `   bunx hamur migrate ${codemod}`,
        "     Writes only hamur-migration.md. Read it and commit it.",
        `   bunx hamur migrate ${codemod} --write --dry-run`,
        "     Shows what it rewrites, moves and deletes. Read the deletes.",
        `   bunx hamur migrate ${codemod} --write`,
        "     Does it. If it changed a file, commit this alone.",
        `   It leaves to you: ${leaves}`,
      ]
    : [
        `3. Set up on a new branch. ${install} There is no codemod for ${from}: ${guide ? "go through the tables of the guide, row by row." : "work from the list you made."}`,
      ]

const HAMUR = "Hamur (npm package `hamur`), a full-stack web framework for Bun"
const SAME =
  'In the end every public URL answers as it does now: same status, same redirect, same title. Only what "Different by design" lists may change.'

function opening(framework: Framework, from: string): string {
  if (framework.last) return `Move this app to ${HAMUR}. ${SAME}`
  if (framework.id === "vite") return `Move this Vite single-page app to ${HAMUR}. ${SAME}`
  return `Move this app from ${from} to ${HAMUR}. ${SAME}`
}

function movePrompt(framework: Framework, choice: AppChoice): string[] {
  const from = framework.inPrompt ?? framework.name
  const docs = docsOf(framework)
  return [
    opening(framework, from),
    "",
    "Read in full before you change a file:",
    `- ${RAW_URL}${SKILL}`,
    "  The order of work and its rules. If you have the skill hamur:migrate, use that instead.",
    ...(framework.guide
      ? [`- ${guideUrl(framework)}.md`, `  What each ${from} name becomes in Hamur.`]
      : [
          `- There is no guide for ${from}. Once hamur is installed, read these in node_modules/hamur/docs/ and make the list yourself: ${docs.read.join(", ")}. In short: ${docs.becomes}.`,
        ]),
    "After the install the docs are in node_modules/hamur/docs/. Look every name up there. Never guess one.",
    "",
    "This app:",
    screens(framework, choice),
    host(choice),
    choice.parts
      ? "- Size: part by part. Ask me which part goes first. A `proxy` route rule sends every other URL to the old deployment (route-rules.md)."
      : "- Size: the whole app, in one branch.",
    "- URLs: `redirect(to)` is 302 and a redirect rule is 307 unless you give a status, and a rule with a fixed target drops the query. A page answers with and without a slash at the end, and only in its own letter case. `app.trailingSlash` and `app.caseSensitive` change that (api-reference/routing-details.md). Give each what the old app sent.",
    ...(framework.notes ?? []).map((note) => `- ${note}`),
    ...(framework.id === "nuxt" && choice.nuxtUi
      ? [
          `- It uses Nuxt UI: keep it, and add the files that ${SERVER_URL}/nuxt-ui.md lists. The codemod does not write them.`,
        ]
      : []),
    "",
    "Different by design. List these for me when you finish, and do not work around them:",
    ...DIFFERS.map((line) => `- ${line}`),
    "If another service posts to the URL of a page, ask me: a request middleware can keep that POST. A handler with that `route` would take the page away.",
    "",
    "Work in this order:",
    `1. Look. Run \`git status\`; if anything is uncommitted, show it and wait. Read the host, every URL and the checks from the code. If the app starts, save the status, redirect, <title> and visible text of its URLs in a file outside the repository: each page also with a slash at the end and in another letter case, an unknown URL, each redirect with a query, each endpoint with its body and an error, and each form posted valid and invalid. Never post to a database with real data.`,
    `   Hamur needs Bun ${BUN} or newer to build. On a Node host the built server needs Node ${NODE} or newer: look in engines, .nvmrc, the Dockerfile and CI. If it is older, ask me in step 2 whether to raise it (assume yes) or to run the server on Bun.`,
    "2. Ask me once, in one message, only what the code does not say, each question with the answer you would assume. If nothing is open, show the plan in a few lines and start.",
    ...setup(framework, from),
    `   ${framework.shelve ? `${framework.shelve} ` : ""}Then \`git mv\` what is left of the old app into old/, as the skill says. What a moved page imports goes to app/, not to old/. Keep the app's own TypeScript version, and add .hamur, .output and old to what its linter ignores.`,
    "4. Move one part at a time: config and environment, layout and styles, all pages with their data, forms, endpoints, login and middleware, tests, CI and deploy files. The pages are one part: a link to a page that is not there fails the typecheck, and so does a page the codemod left unfinished.",
    '   After each part run `bunx hamur typecheck`, `bunx hamur build`, `bunx hamur preview --check` and the app\'s own tests and lint. Green does not mean that the pages work, since `preview --check` requests only "/" and prerendered pages: start `bunx hamur preview`, request every saved URL, submit every form to the `action` of its rendered page, and compare. Then commit.',
    "",
    "Never:",
    ...NEVER.map((line) => `- ${line}`),
    "",
    "Done when every URL of step 1 answers as before, but for what differs by design, and every check passes. Then tell me what moved, each difference a visitor or another service can notice, the new environment variables, the deploy steps, and what is left to delete. I merge and deploy.",
  ]
}

const rulesPrompt = (framework: Framework): string[] => [
  `Move the permission rules of this app from ${framework.inPrompt ?? framework.name} to the authorization of Hamur. Only the rules: this is not a move of a whole app.`,
  "The app that enforces them must already run on Hamur, with `hamur` in its package.json. If it does not, stop and tell me: a PHP or Express app cannot load these files. If the old rules are in another repository, ask me for its path.",
  "",
  "Read in full before you change a file:",
  `- ${guideUrl(framework)}.md`,
  "  What each gate, policy and ability becomes.",
  `- ${SERVER_URL}/authorization.md`,
  "  How rules work in Hamur, one app in steps.",
  "",
  "There is no codemod for this. By hand, on a new branch, in this order:",
  "1. Run `git status`; if anything is uncommitted, show it and wait. List every gate, policy method, `can` and `cannot`, and each place that checks one, with file and line.",
  "2. Write the actions and models in server/policies/schema.cedarschema.",
  "3. Write each rule as a `permit`, and each `cannot` or inverted rule as a `forbid`, in server/policies/*.cedar. A `forbid` always wins and nothing is allowed by default, so tell me about each rule whose result depended on its order. A rule on single fields becomes an action of its own, and `redact` in the handler.",
  "4. Write server/policies/entities.ts: who is signed in, and a source for each model a rule reads.",
  "5. Add the `authorize` key to each handler that was guarded. Where a list was filtered by user, use `authorizedWhere`. With the key a signed-out visitor gets 401: a handler that guests may call has no key, so write that check in it and tell me. `authorize` is refused beside `cache` or `prerender`: remove those there, and tell me.",
  "6. In the screens, `@can` and `ability.can` become `can` from hamur/app, and the handler that loads the data of that screen calls `exposeDecisions` with the same actions and resources. Without it `can` is always false, and the button is gone for everyone. `can` only hides: the server decides again on every call.",
  "7. Move the policy tests to `createAuthorizer` from hamur/test: for each rule one user who may and one who may not. Run `bunx hamur typecheck`, `bunx hamur build` and `bun test`; the build is what checks the policies. Commit.",
  "",
  "Never push, deploy, run git stash, git reset or git clean, touch a database with real data, or delete a policy test.",
  "",
  "Done when each check of step 1 has a rule, a handler that enforces it and a test. List the pairs, and every rule you could not carry over. I merge and deploy.",
]

/** The prompt that moves an app, or its permission rules, to Hamur. */
export function appPrompt(choice: AppChoice): string {
  const framework = frameworkOf(choice.from)
  return (framework.rules ? rulesPrompt(framework) : movePrompt(framework, choice)).join("\n")
}

const KEYBOARD =
  "4. After each component: run the typecheck, the tests and the lint. Green does not mean that it works: open each screen that uses it, compare it with the one you saved, and use it with the keyboard: Tab, Enter, Space, Esc and the arrow keys. Then commit."

const baseUiPrompt = ({ id, name }: Library): string[] => {
  const pkg = `@hamur/ui-${id}`
  return [
    `Move the components of this app from @base-ui/react to Hamur UI (${pkg}). Screens look and behave as they do now.`,
    "",
    "Read before you change a file:",
    `- ${RAW_URL}apps/ui-showcase/src/content/frameworks/${id}.md`,
    '  The part "Coming from @base-ui/react" lists every rename.',
    `- ${RAW_URL}apps/ui/BREAKING.md`,
    "  What behaves differently.",
    `- ${RAW_URL}apps/ui-showcase/src/content/<component>.md, for each component the app uses`,
    '  If it has a part "Coming from @base-ui/react", follow it.',
    "",
    "No command does this. Work in this order:",
    "1. Run `git status`; if anything is uncommitted, show it and wait. List every import of @base-ui/react with file and line. If the app starts, save a picture or the text of each screen that uses one outside the repository.",
    `2. On a new branch, install ${pkg} beside the old package.`,
    id === "react"
      ? "3. One component at a time: change the import from `@base-ui/react/<component>` to `@hamur/ui-react/<component>`. Props, parts, data attributes and errors are the same."
      : `3. One component at a time: write it in ${name} with \`${pkg}/<component>\` and the renames of the first page.`,
    KEYBOARD,
    "",
    "Never push, never run git stash, git reset or git clean, never change styles or texts on the way, and never turn a check green with `any`, `@ts-ignore` or a deleted test.",
    "",
    "Done when no file imports @base-ui/react and every check passes. Tell me each difference you saw. Ask me before you remove the old package.",
  ]
}

const shadcnPrompt = ({ id, name }: Library): string[] => [
  `Move the shadcn/ui components of this app to the styled layer of Hamur UI, for ${name}. The names, variants and tokens are the same; the behavior comes from Hamur UI.`,
  "",
  "Read before you change a file:",
  `- ${UI_URL}/ui/installation`,
  "  Tokens and setup. An app that ran `shadcn init` already has the tokens.",
  `- ${RAW_URL}packages/ui/docs/<component>.md, for each component the app uses`,
  '  Where it says "Differences from shadcn\'s", follow it.',
  "",
  "No codemod does this. Work in this order:",
  "1. Run `git status`; if anything is uncommitted, show it and wait. List the files of components/ui, which of them this app has edited, and who imports each. If the app starts, save a picture or the text of each screen that uses one outside the repository.",
  "2. On a new branch, one component at a time:",
  `   ${
    id === "svelte"
      ? `npx shadcn-svelte@1.8.0 add ${UI_URL}/r/shadcn-svelte/<component>.json`
      : `npx shadcn@4.23.0 add ${UI_URL}/r/${id}/<component>.json`
  }`,
  "   It can write over the file of that name. Read the diff and put the app's own edits back.",
  "3. Change the places that use it where the docs name a difference. Look twice at form (no react-hook-form), toast (in place of sonner), calendar (values are strings, not Date), chart (Unovis, not Recharts), command (not cmdk) and carousel (no Embla).",
  KEYBOARD,
  "",
  "Never push, never run git stash, git reset or git clean, never drop an edit of ours without telling me, and never turn a check green with `any`, `@ts-ignore` or a deleted test.",
  "",
  "Done when each component of step 1 is moved or named as one Hamur UI does not have, and every check passes. Tell me each difference you saw. Ask me before you remove the old packages.",
]

/** The prompt that moves an app's components to Hamur UI. */
export const uiPrompt = ({ library, to }: UiChoice): string =>
  (library === "shadcn" ? shadcnPrompt : baseUiPrompt)(libraryOf(to)).join("\n")
