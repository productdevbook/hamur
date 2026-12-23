import { isTag, sectionAt } from "../ast.ts"
import type { Article, DocPage, ModulePage, Variant } from "../article.ts"
import { codeBlock, highlight } from "../code.ts"
import { attribute, escapeHtml, inlineCode } from "../html.ts"
import { MODULE_FACTS } from "../module-facts.ts"
import type { ModuleChoice, ModuleFacts } from "../module-facts.ts"
import { MODULES, MODULE_NAMES, setupOf } from "../module-list.ts"
import { addCommand, answer, configCode } from "../module-setup.ts"
import type { Setup } from "../module-setup.ts"
import { href, link, menuGroup, menuPages, pageList, trail } from "../nav.ts"
import { moduleObject } from "../objects.ts"
import { block } from "../page.ts"
import { cap, caps, command, dataTable, lamp, steps } from "../parts.ts"
import { GITHUB_URL } from "../shell.ts"
import { ADDITIONS, STEPS, codeOf } from "./make-a-module.ts"

const LIBRARY_NAMES: Record<string, string> = {
  angular: "Angular",
  html: "HTML",
  preact: "Preact",
  qwik: "Qwik",
  react: "React",
  solid: "Solid",
  svelte: "Svelte",
  vue: "Vue",
}

const factsOf = (name: string): ModuleFacts => MODULE_FACTS[name]!

const sideOf = (path: string): string => {
  const [, own] = Object.entries(MODULE_FACTS).find(([, { page }]) => page === path) ?? []
  // The pages below a module's own: the guides of the CMS.
  const below = menuPages().filter((page) => page.path.startsWith(`${path}/`) && page.section.title === "Modules")
  const group = below.length ? below.filter((page) => page.group === below[0]!.group) : []
  return (
    (own && group.length ? menuGroup(own.title, pageList([{ path, title: "Overview" }, ...group], path)) : "") +
    menuGroup(
      "Modules",
      pageList(
        MODULE_NAMES.map((name) => ({ path: factsOf(name).page, title: name })),
        path,
      ),
    ) +
    menuGroup(
      "Your own",
      pageList(
        [
          { path: "/modules", title: "Make a module" },
          { path: "/module-list", title: "All modules" },
        ],
        path,
      ),
    )
  )
}

const how = (code: string): string => `<code class="sv-how">${highlight(code, "tsx")}</code>`

const upper = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

const brings = ({ parts }: ModuleFacts): string =>
  dataTable(
    ["Name", "What it is", "In your app"],
    parts.map(({ name, kind, place, text, code }) => [
      `<code>${escapeHtml(name)}</code>`,
      `<b>${upper(kind)}.</b> ${escapeHtml(text)}${code ? how(code) : ""}`,
      `<code>${escapeHtml(place)}</code>`,
    ]),
    "What you get",
  )

/** What decides on the left and what follows on the right; rows with one answer share a line. */
function choice({ title, left, right, rows }: ModuleChoice): string {
  const lines = Object.values(Object.groupBy(rows, ({ gets, text }) => `${gets}\0${text}`)) as (typeof rows)[]
  return dataTable(
    [upper(left), upper(right), "How"],
    lines.map((same) => [
      escapeHtml(same.map(({ when }) => when).join(", ")),
      inlineCode(same[0]!.gets),
      escapeHtml(same[0]!.text) + (same[0]!.code ? how(same[0]!.code) : ""),
    ]),
    title,
  )
}

/** Who gets where behind the two guards of `samples/auth/door.ts`. */
const DOOR = (): string =>
  dataTable(
    ["Who asks", "Asks for", "Gets"],
    [
      ["Nobody", "<code>/admin</code>", `${lamp(302)} to <code>/login?redirect=/admin</code>`],
      ["Nobody", "<code>listUsers</code>", `${lamp(401)} Unauthorized`],
      ["A member", "either one", `${lamp(403)} Forbidden`],
      ["An admin", "<code>/admin</code>", `${lamp(200)} the page`],
      ["An admin", "<code>listUsers</code>", `${lamp(200)} the users`],
    ],
    "Who gets to the admin page",
  )

const band = (id: string, title: string, lead: string, html: string): string =>
  block(
    `<div class="sv-head"><h2 id="${id}">${title}</h2><p class="sv-lead">${lead}</p></div>${html}`,
    `data-tone="soft" aria-labelledby="${id}"`,
  )

function ownBand(name: string, { choice: own }: ModuleFacts): string {
  if (own) return band(own.id, own.title, inlineCode(own.lead), choice(own))
  return name === "auth"
    ? band(
        "door",
        "Who gets to the admin page?",
        "Two guards in a row: <code>requireUser</code>, then <code>requireAdmin</code>.",
        DOOR(),
      )
    : ""
}

const tile = ([name, text]: [string, string]): string =>
  link(factsOf(name).page, `${moduleObject(name)}<span><b>${name}</b>${escapeHtml(text)}</span>`, {
    class: "sv-modlink",
  })

const tiles = (modules: Record<string, string>): string =>
  `<div class="sv-modlinks">${Object.entries(modules).map(tile).join("")}</div>`

function plate({ name, version, libraries, peers }: ModulePage, { title, hosts, needs, also }: ModuleFacts): string {
  const beside = peers.length
    ? `<p>${peers.map((peer) => `<code>${peer}</code>`).join(", ")} in your app.</p>`
    : "<p>No other module.</p>"
  const part = (heading: string, html: string) => `<div><h2>${heading}</h2>${html}</div>`
  return `<section class="sv-plate" aria-label="What ${title} works with">${[
    part(
      "UI libraries",
      `<ul class="sv-libline">${libraries.map((id) => `<li>${LIBRARY_NAMES[id]}</li>`).join("")}</ul>`,
    ),
    part("Hosts", `<p>${escapeHtml(hosts)}.</p>`),
    needs ? part("Needs", tiles(needs)) : also ? part("Goes with", tiles(also)) : part("Needs", beside),
    part(
      "Version",
      `<p>${version}, with every Hamur.<br><a href="${GITHUB_URL}/tree/main/packages/${name}">Source on GitHub</a></p>`,
    ),
  ].join("")}</section>`
}

const config = (picked: Setup[]) => ({ name: "hamur.config.ts", language: "ts", code: configCode(picked) })

/** How the app gets the module: the command, the config it writes, and the files a new app has. */
function addIt(module: ModulePage, { needs, install }: ModuleFacts): string {
  const { kind, files = {}, usage, configure } = module
  const said =
    kind === "package"
      ? `The command installs the package and leaves your config alone.${usage ? ` ${inlineCode(usage)}` : ""}`
      : needs
        ? "One command installs them and writes the lines below into your config."
        : "The command installs the package and writes this line into your config."
  const code = kind === "package" ? command(addCommand([setupOf(module)])) : codeBlock(config([setupOf(module)]))
  return `<h2 id="add-it">Add it</h2><p>${said}</p>${code}${
    install ? `<p>By hand:</p>${codeBlock({ language: "sh", code: install })}` : ""
  }${Object.entries(files)
    .map(
      ([path, text]) =>
        `<p>A new app also gets <code>${path}</code>.</p>${codeBlock({ name: path, language: path.split(".").at(-1)!, code: text.trimEnd() })}`,
    )
    .join("")}${configure ? `<h3 id="with-options">With options</h3>${codeBlock(configure)}` : ""}`
}

const NAMES_OPEN = "Each name links to its place in the reference."

function readOn({ name, names }: ModulePage): string {
  if (!names.length) return ""
  const api = `/api-reference/${name}`
  return `<h2 id="names">${names.length === 1 ? "One name" : `${names.length} names`} in the reference</h2><details class="u-details sv-apinames"><summary>${NAMES_OPEN}</summary><ul>${names.map(([title, id]) => `<li>${link(`${api}#${id}`, escapeHtml(title))}</li>`).join("")}</ul></details>`
}

function modulePager(name: string): string {
  const at = MODULE_NAMES.indexOf(name)
  const [previous, next] = [MODULE_NAMES[at - 1], MODULE_NAMES[at + 1]]
  const text = (label: string, title: string) => `<div><span>${label}</span>${title}</div>`
  return `<nav class="u-pager sv-modpager" aria-label="Previous and next module">${
    previous
      ? link(factsOf(previous).page, moduleObject(previous) + text("Previous", previous), { rel: "prev" })
      : link("/module-list", text("Back to", "All modules"), { rel: "prev" })
  }${
    next
      ? link(factsOf(next).page, text("Next", next) + moduleObject(next), { rel: "next" })
      : link("/modules", text("Next", "Make your own"), { rel: "next" })
  }</nav>`
}

/** The page of a first-party module: what it brings and what it works with, before the text of its docs. */
export function modulePage(page: DocPage, { id, nodes }: Article): Variant {
  const module = page.module!
  const { name, use } = module
  const facts = factsOf(name)
  return {
    nodes,
    lead: "",
    wall: `<section class="u-wall sv-top-wall sv-mod-wall"><div class="sv-mod-top"><div>${trail([["/module-list", "Modules"]], facts.title)}<h1${id ? ` id="${id}"` : ""}>${facts.title}</h1><p class="u-lead">${escapeHtml(facts.lead)}</p>${command(addCommand([setupOf(module)]))}</div><div class="sv-mod-object">${moduleObject(name)}</div></div></section>`,
    bands:
      block(`<h2 id="what-you-get">What you get</h2>${brings(facts)}`, 'data-gets aria-labelledby="what-you-get"') +
      plate(module, facts) +
      ownBand(name, facts),
    before: `${addIt(module, facts)}${use ? `<h2 id="use-it">Use it</h2>${codeBlock(use)}` : ""}${
      facts.needs && facts.also
        ? `<h2 id="better-with">Better with</h2><p>None of these is needed. When one is there, ${facts.title} uses it.</p>${tiles(facts.also)}`
        : ""
    }`,
    after: readOn(module),
    pager: modulePager(name),
    side: sideOf(page.path),
  }
}

const slot = (html: string, name?: string): string => `<li${attribute("class", name)}>${html}</li>`

const FIRST = ["auth", "db"]

/** Drops the heading "The list" and its text: the modules above the page take their place. */
export function moduleListPage({ modules = [] }: DocPage, { nodes }: Article): Variant {
  const at = nodes.findIndex((node) => isTag(node, "h2") && node[1].id === "the-list")
  const [registry, ...rest] = nodes.slice(at + 1 + sectionAt(nodes, at).length)
  const own = MODULES.filter((entry) => entry.firstParty)
  const of = (name: string) => modules.find((entry) => entry.name === name)!
  const categories = [...new Set(own.map((entry) => entry.category))].sort()
  const picks = own.map(({ name, description }) => {
    const { kind, options, needs, only } = setupOf(of(name))
    return slot(
      `<button type="button" class="sv-mod" aria-pressed="${FIRST.includes(name)}" data-module="${name}" data-kind="${kind}"${options ? ` data-options="${escapeHtml(options)}"` : ""} data-needs="${needs.join(" ")}"${only ? ` data-only="${only}"` : ""} data-page="${href(factsOf(name).page)}">${moduleObject(name)}<div><b>${name}</b><span>${escapeHtml(description)}</span></div></button>`,
    )
  })
  const picked = FIRST.map((name) => setupOf(of(name)))
  const libraries = Object.keys(LIBRARY_NAMES)
  const fits = (id: string) => own.filter(({ name }) => of(name).libraries.includes(id)).length
  const [first] = libraries as [string]
  return {
    nodes: [registry!, ...nodes.slice(0, at), ...rest],
    alone: true,
    side: "",
    crumb: trail([["/", "Server"]], "Modules"),
    title: "What can I add?",
    lead: `${own.length} modules are released with every Hamur, at the same version. Pick some: the command and the config follow.`,
    bands: `${block(
      `<div class="sv-mods" data-modules><ul class="sv-slots" aria-label="Modules">${picks.join("")}${slot(
        link(
          "/modules",
          '<i aria-hidden="true">+</i><div><b>Make your own</b><span>One file that adds what your app needs. Seven steps, up to npm.</span></div>',
          { class: "sv-mod" },
        ),
        "sv-own-slot",
      )}</ul><div class="sv-side">${command(addCommand(picked), { "data-module-command": true })}<p class="sv-said" aria-live="polite" data-module-said>${answer(picked)}</p><div data-module-config>${codeBlock(config(picked))}</div><p class="sv-modpages" data-module-pages>Read about ${FIRST.map((name) => link(factsOf(name).page, name)).join(" and ")}.</p></div></div>`,
      'id="the-list" data-first data-tone="soft" aria-label="Pick modules"',
    )}${block(
      `<div class="sv-head"><h2 id="fit">Does it fit my library?</h2><div><p class="sv-lead" role="status" data-fit-say>${fits(first)} of ${own.length} modules run with ${LIBRARY_NAMES[first]}. The dashed ones do not.</p>${caps(
        "My app uses",
        libraries.map((id) =>
          cap(LIBRARY_NAMES[id]!, 46, { "aria-pressed": String(id === first), "data-library-key": id }),
        ),
        { "data-fit": true },
      )}</div></div><div class="sv-cats">${categories
        .map(
          (category) =>
            `<section><h3>${escapeHtml(category)}</h3><ul>${own
              .filter((entry) => entry.category === category)
              .map(
                ({ name, description }) =>
                  `<li data-libraries="${of(name).libraries.join(" ")}"${of(name).libraries.includes(first) ? "" : " data-no"}>${link(factsOf(name).page, `${moduleObject(name)}<span><b>${name}</b>${escapeHtml(description)}</span>`)}</li>`,
              )
              .join("")}</ul></section>`,
        )
        .join(
          "",
        )}<section><h3>Yours</h3><ul><li class="sv-own">${link("/modules", '<i aria-hidden="true">+</i><span><b>your own</b>Make a module in seven steps</span>')}</li></ul></section></div>`,
      'aria-labelledby="fit"',
    )}`,
  }
}

/** How to write a module: seven steps, then every call that `setup` has for it. */
export function makeModulePage(page: DocPage, { nodes }: Article): Variant {
  const { samples = {} } = page
  const list = STEPS.map(({ title, text, file, show, answer }) => ({
    title,
    text: `<p>${text}</p>`,
    code:
      codeBlock({ ...file, code: typeof show === "string" ? samples[show]!.trimEnd() : show.code }) +
      (answer ? codeBlock(answer) : ""),
  }))
  const adds = Object.entries(ADDITIONS)
    .map(
      ([group, calls]) =>
        `<h3>${group}</h3>${calls
          .map(
            (call) =>
              `<div class="sv-add1"><div><h4>${call.name}</h4><p>${escapeHtml(call.text)}</p><p>In the app: <code>${escapeHtml(call.place)}</code></p></div><pre tabindex="0" aria-label="${call.name}"><code>${highlight(codeOf(call, samples), "tsx")}</code></pre></div>`,
          )
          .join("")}`,
    )
    .join("")
  return {
    nodes,
    crumb: trail([["/module-list", "Modules"]], "Make a module"),
    title: "How do I make a module?",
    lead: "A module is one file that adds things to an app. Seven steps take it from your folder to other people's.",
    bands:
      block(steps(list, "h2"), 'data-first aria-label="Seven steps"') +
      band(
        "what-can-setup-add",
        "What can setup add?",
        "Everything you can do with files. Each one is a call in <code>setup</code>.",
        `<div class="sv-adds">${adds}</div>`,
      ),
    side: sideOf(page.path),
  }
}
