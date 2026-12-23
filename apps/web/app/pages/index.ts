import { island, useAsyncData, useHead } from "@hamur/adapter-html"
import { getHome } from "#server"
import { SITE_URL as MIGRATE_URL } from "@hamur/migrate-site/data/frameworks"
import type { HomeSource } from "../../build/home-source.ts"
import { METRICS, barList, barsOf, behind } from "../../lib/bench.ts"
import { SPONSOR } from "../../lib/brand.ts"
import { NAMESPACE_URL } from "../../lib/ci.ts"
import { codeBlock, highlight } from "../../lib/code.ts"
import { attribute, escapeHtml } from "../../lib/html.ts"
import { MODULE_FACTS } from "../../lib/module-facts.ts"
import { MODULE_NAMES } from "../../lib/module-list.ts"
import { namespaceMark } from "../../lib/namespace-mark.ts"
import { href, link } from "../../lib/nav.ts"
import { moduleObject, object } from "../../lib/objects.ts"
import { block, frame } from "../../lib/page.ts"
import { cap, caps, command, dataTable, lamp } from "../../lib/parts.ts"
import { GITHUB_URL, UI_URL } from "../../lib/shell.ts"
import { useSocial } from "../../lib/social.ts"
import { SPONSORS } from "../../lib/sponsors-data.ts"
import home from "../components/home.ts?script"
import MovePicker from "../islands/MovePicker.ts"
import "../styles/home.css"

const DESCRIPTION =
  "A full-stack web framework for Bun: zero dependencies, one core for React, Vue, Preact, Svelte, Solid, Angular and plain HTML, built for Bun, Node, Workers and static hosts."

const head = (id: string, title: string, lead: string): string =>
  `<div class="sv-head"><h2 id="${id}-t">${title}</h2><p class="sv-lead">${lead}</p></div>`

const part = (id: string, tone: string, html: string): string =>
  block(html, `id="${id}" data-tone="${tone}" aria-labelledby="${id}-t"`)

const file = (name: string, code: string): string => codeBlock({ name, language: name.split(".").at(-1)!, code })

/** One key of a group: `data-<name>` holds its value, and the first is down. */
const keys = (name: string, size: number, list: [value: string, label: string][]): string[] =>
  list.map(([value, label], at) => cap(label, size, { "aria-pressed": String(at === 0), [`data-${name}`]: value }))

const BOOKS = ["emma", "emma-1815", "dune", "unknown"]
const HANDLERS = { book: "getBook", reviews: "listReviews" }

const socket = (id: string, name: string, label?: string): string =>
  label
    ? `<button type="button" class="sv-port out" data-port="${id}" aria-pressed="true" aria-label="${label}"></button>`
    : `<span class="sv-port in" data-port="${id}" aria-hidden="true"></span><code>${name}</code>`

const hero = ({ init, reads }: HomeSource): string => `<section class="u-wall sv-hero" aria-labelledby="hero-t">
<div class="sv-hero-top"><div><h1 id="hero-t">The server is already wired</h1><p class="u-lead">Hamur is a full-stack web framework for Bun. A page names what it reads, a function on the server answers, and the types come along. Write the pages in Angular, Preact, React, Solid, Svelte, Vue or plain HTML.</p><div class="sv-acts">${link("/docs", "Get started", { class: "u-btn", "data-variant": "primary" })}${command(init.split("\n")[0]!)}</div></div>
<div class="sv-page" aria-live="polite"><p class="sv-addr"><span data-url>localhost:3000/books/emma</span>${lamp(200)}</p><div class="sv-view"><div><p class="sv-book" data-title>Emma</p><span>getBook</span></div><div><p data-reviews>0 reviews</p><span>listReviews</span></div></div></div></div>
<div class="sv-rack sv-night" data-join><div class="sv-ask"><b>GET /books/</b>${caps(
  "Book to ask for",
  keys(
    "book",
    38,
    BOOKS.map((name) => [name, name]),
  ),
)}<div class="sv-log" data-log role="status"><span>${lamp(200)}</span></div></div>
<div class="sv-patch" data-wires><div class="sv-unit"><p class="sv-unit-bar">app/pages/books/[id].tsx<span>the page</span></p><code class="sv-tail">${highlight("export const reads = {", "tsx")}</code>${(
  ["book", "reviews"] as const
)
  .map(
    (key) =>
      `<div class="sv-row" data-read="${key}"><code>${highlight(`  ${reads[key]}`, "tsx")}</code>${socket(`page-${key}`, key, `Cable from ${key} to ${HANDLERS[key]}`)}</div>`,
  )
  .join(
    "",
  )}<code class="sv-tail">}</code></div><div></div><div class="sv-unit sv-server"><p class="sv-unit-bar">server/book.ts<span>the server</span></p>${(
  ["book", "reviews"] as const
)
  .map((key) => `<div class="sv-row">${socket(`srv-${key}`, HANDLERS[key])}</div>`)
  .join("")}</div></div>
<p class="sv-hero-hint" data-hint>Pull a plug out, or press it: the page loses that part.</p></div></section>`

const libraries = ({ libraries: list, handler }: HomeSource): string =>
  part(
    "libraries",
    "plain",
    `${head("libraries", "Swap the front, keep the server", `One core serves every UI library. Change the library and the page file changes; the handler stays as it is. ${link("/adapters", "Adapters")}`)}${caps(
      "UI library",
      keys(
        "lib",
        48,
        list.map(({ id, library }) => [id, library]),
      ),
      { "data-libs": true },
    )}<div class="sv-swap"><div>${list.map(({ id, name, code }, at) => `<div data-lib-code="${id}"${at ? " hidden" : ""}>${file(name!, code)}</div>`).join("")}</div><div>${file("server/post.ts", handler)}<dl class="sv-pairs"><div><dt>You install</dt><dd><code data-lib-package>@hamur/adapter-${list[0]!.id}</code></dd></div><div><dt>The core has</dt><dd>0 dependencies</dd></div></dl></div></div>`,
  )

const FILES: [file: string, answers: string[], gets: string][] = [
  ["index.tsx", ["/"], ""],
  ["about.tsx", ["/about"], ""],
  ["blog/index.tsx", ["/blog"], ""],
  ["blog/archive.tsx", ["/blog/archive"], ""],
  ["blog/[slug].tsx", ["/blog/hello"], 'params.slug = "hello"'],
  ["docs/[...path].tsx", ["/docs/a/b/c"], 'params.path = ["a", "b", "c"]'],
  ["users/[[id]].tsx", ["/users", "/users/5"], 'params.id = "5"'],
  ["_not-found.tsx", [], ""],
]

const code = (text: string): string => `<code>${escapeHtml(text)}</code>`

const routing = (): string =>
  part(
    "routing",
    "wall",
    `${head("routing", "The file name is the address", `There is no route table to keep. Square brackets take a value from the URL, and an exact name wins over them. ${link("/routing", "Routing")}`)}<div class="sv-sheet">${dataTable(
      ["File in app/pages", "Answers", "The page gets"],
      FILES.map(([name, answers, gets]) => [
        `<code>${name.replace(/\[.*\]/, "<mark>$&</mark>")}</code>`,
        answers.map(code).join(" and ") || "every other address",
        gets && code(gets),
      ]),
      "Files and addresses",
    )}</div>`,
  )

const reply = (title: string, sent: string, status: number, answer: string): string =>
  `<h3>${title}</h3><p>${code(sent)}${lamp(status)}</p><pre tabindex="0" aria-label="The answer: ${status}" data-s="${String(status)[0]}">${escapeHtml(answer)}</pre>`

const handlers = ({ schema }: HomeSource): string =>
  part(
    "handlers",
    "plain",
    `<div class="sv-two"><div><h2 id="handlers-t">A wrong request never gets in</h2><p class="sv-lead">Export a function from <code>server/index.ts</code> and a page can read it. A <code>route</code> gives it an address too. The schema runs before your code does. ${link("/server", "Server")}</p>${file("server/post-rename.ts", schema)}</div>
<div class="sv-replies">${reply("With a title", '{ "title": "Hello, Hamur" }', 200, '{\n  "id": 1,\n  "title": "Hello, Hamur"\n}')}${reply("With an empty one", '{ "title": "" }', 400, '{\n  "status": 400,\n  "message": "Validation failed",\n  "data": { "issues": [{\n    "in": "body",\n    "path": ["title"],\n    "message": "Write a title"\n  }] }\n}')}</div></div>`,
  )

const LIGHTS = ["MISS", "HIT", "HIT", "HIT"]

const cache = ({ cacheRule }: HomeSource): string =>
  part(
    "cache",
    "case",
    `<div class="sv-cache sv-night"><div><h2 id="cache-t">Render once, answer many</h2><p class="sv-lead">One rule keeps the answer for ten minutes. After that the next reader still gets it at once, while Hamur renders a new one behind it. ${link("/caching-and-isr", "Caching and ISR")}</p>${file("hamur.config.ts", cacheRule)}</div>
<div><div class="sv-tally"><div><b data-rendered>1</b>rendered</div><div><b data-answered>4</b>answered</div></div><div class="sv-leds" aria-hidden="true">${Array.from({ length: 40 }, (_, at) => `<i${attribute("data-l", LIGHTS[at])}></i>`).join("")}</div><p class="sv-key"><span><i data-l="MISS"></i>rendered first</span><span><i data-l="HIT"></i>from the cache</span><span><i data-l="STALE"></i>from the cache, renewed behind it</span></p>
<div class="sv-caps">${cap("Ask for /blog/hello", 54, { "data-lit": true, "data-do": "ask" })}${cap("Let 11 minutes pass", 54, { "data-do": "wait" })}${cap("Change the post", 54, { "data-do": "change" })}</div>
<div class="sv-lines" role="log" aria-label="Requests" data-lines>${LIGHTS.map((state) => `<p>GET /blog/hello <b>200</b> <span>x-hamur-cache:</span> <em>${state}</em></p>`).join("")}</div><p class="sv-fine"><code>hamur dev</code> sends this header. A build leaves it off until you turn it on.</p></div></div>`,
  )

const MODES: [id: string, name: string, line: string, sends: string, ships: string][] = [
  ["ssr", "Server-rendered", "no line, the default", "rendered HTML", "the app entry and the page chunks"],
  [
    "islands",
    "Island page",
    'meta = { hydrate: "islands" }',
    "HTML with <hamur-island> elements",
    "the island runtime and the islands it uses",
  ],
  ["free", "Script-free", "meta = { scripts: false }", "HTML, sent whole", "no script of Hamur's"],
  [
    "pre",
    "Prerendered",
    "meta = { rules: { prerender: true } }",
    "a file written at build",
    "the same as a server-rendered page",
  ],
  [
    "spa",
    "Single-page app",
    "meta = { ssr: false }",
    "the shell; the browser renders the page",
    "the same as a server-rendered page",
  ],
]

const rendering = (): string =>
  part(
    "rendering",
    "plain",
    `${head("rendering", "Ship only the script a page needs", `Each page chooses for itself, with one line. These are five of the ways. ${link("/rendering-modes", "All rendering modes")}`)}<ul class="sv-five">${MODES.map(([id, name, line, sends, ships]) => `<li><div class="sv-mini-page" data-mode="${id}" aria-hidden="true"><i></i><i></i><i></i></div><h3>${name}</h3>${code(line)}<p>Sends ${escapeHtml(sends)}.</p><p>Ships ${ships}.</p></li>`).join("")}</ul><p class="sv-key"><span><i data-runs></i>runs script in the browser</span><span><i></i>stays HTML</span></p>`,
  )

const keep = (picture: string, title: string, text: string, page: string, name: string, source: string): string =>
  `<section>${picture}<h3>${title}</h3><p>${text} ${link(page, "Docs", { "aria-label": `Docs: ${title}` })}</p>${file(name, source)}</section>`

const data = ({ storage, database, schedule }: HomeSource): string =>
  part(
    "data",
    "soft",
    `${head("data", "Keep it, store it, run it later", "Storage and tasks are two keys in <code>hamur.config.ts</code>. The database is a module.")}<div class="sv-keep">${keep(moduleObject("blob"), "Storage", "A folder, SQLite, Redis, S3 and others. Change the line, and the code that reads stays.", "/storage-and-cache", "hamur.config.ts", storage)}${keep(moduleObject("db"), "Database", "SQL with typed rows. Postgres, MySQL, SQLite or Cloudflare D1.", "/database", "server/todos.ts", database)}${keep(object("p-server"), "Tasks", "A schedule names a task. Times are in UTC.", "/tasks", "hamur.config.ts", schedule)}</div>`,
  )

const chat = (name: string): string =>
  `<form class="sv-chat" data-chat="${name}"><p class="sv-top">${name}</p><ol aria-label="Messages in ${name}'s window"><li${name === "Grace" ? " data-me" : ""}><b>Grace</b>Is the new page up?</li><li${name === "Ada" ? " data-me" : ""}><b>Ada</b>Yes, at /blog/hello.</li></ol><div><input class="u-input" maxlength="500" placeholder="Write as ${name}" aria-label="Message from ${name}" autocomplete="off"><button type="submit" class="u-btn" data-variant="primary">Send</button></div></form>`

const realtime = ({ socket: source }: HomeSource): string =>
  part(
    "realtime",
    "plain",
    `${head("realtime", "Send once, reach the room", `A WebSocket is a handler too. Write in either window and both show it. It runs on Bun, Node and Cloudflare. ${link("/realtime", "Realtime")}`)}<div class="sv-talk">${chat("Ada")}${chat("Grace")}<div>${file("server/chat.ts", source)}<p class="sv-fine" role="status" data-sent>Two peers, one topic: lobby</p></div></div>`,
  )

const modules = (): string =>
  part(
    "modules",
    "wall",
    `${head("modules", "Add what you need", `${MODULE_NAMES.length} modules are released with every Hamur, at the same version. One command adds one. ${link("/module-list", "Pick some")} or ${link("/modules", "make your own")}.`)}<ul class="sv-tiles">${MODULE_NAMES.map((name) => `<li>${link(MODULE_FACTS[name]!.page, `${moduleObject(name)}<b>${name}</b>`)}</li>`).join("")}</ul><div class="sv-line">${command("bunx hamur module add auth db")}</div>`,
  )

const deploy = ({ presets, presetCount }: HomeSource): string =>
  part(
    "deploy",
    "soft",
    `${head("deploy", "Build it for any host", `A preset shapes the build for one host. The app stays as it is. ${link("/deploy", `All ${presetCount} presets`)}`)}${dataTable(
      ["Host", "Build it", "Then"],
      presets.map(({ id, name, command: lines }) => {
        const [build = "", then] = lines.split("\n")
        return [
          link(`/deploy/presets/${id}`, name),
          code(build),
          then ? code(then.replace(/^(?:[A-Z]+=\S+ )+/, "")) : "Put the folder on any file host.",
        ]
      }),
      "Hosts",
    )}`,
  )

const longDay = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" })

function benchmarks({ bench }: HomeSource): string {
  const { date, bun, node, machine, react, vue } = bench
  const [first] = METRICS
  return part(
    "benchmarks",
    "plain",
    `${head("benchmarks", "Measured, also where we lose", `The same small app in each framework, on one machine. ${escapeHtml(behind(react))}`)}<div class="sv-bench"${attribute("data-bench", JSON.stringify({ react, vue }))}><div class="sv-metrics" role="tablist" aria-label="Measurement" aria-orientation="vertical">${METRICS.map(({ name }, at) => `<button type="button" role="tab" id="metric-${at}" aria-controls="metric" aria-selected="${at === 0}"${at ? ' tabindex="-1"' : ""}>${name}</button>`).join("")}</div><div id="metric" role="tabpanel" aria-labelledby="metric-0"><div class="sv-bench-say"><p><strong data-metric-name>${first!.name}</strong><span data-metric-way>Shorter is better</span></p>${caps(
      "UI library",
      keys("results", 42, [
        ["react", "React"],
        ["vue", "Vue"],
      ]),
    )}</div><div class="sv-bars" data-bars>${barList(barsOf(react, first!))}</div><p class="sv-fine">Our own run on ${longDay.format(new Date(date))}: Bun ${bun}, Node ${node}, ${escapeHtml(machine.replace("Namespace ", ""))}. Installed size of Hamur counts its source too. <a href="${GITHUB_URL}/blob/main/bench/README.md">Every table and how it is measured</a></p></div></div>`,
  )
}

const move = (): string =>
  part(
    "move",
    "plain",
    `${head("move", "Bring the app you have", `Pick what it runs on, copy the prompt and give it to your coding agent. <a href="${MIGRATE_URL}">Move an app</a>`)}${island(MovePicker, { home: href("/") }, { on: "interaction" })}`,
  )

const devtools = ({ devtools: groups, agent }: HomeSource): string =>
  part(
    "devtools",
    "soft",
    `${head("devtools", "Lift the lid while it runs", `Shift, Alt and D open a panel over your page that shows what the app is made of. It never reaches a build. ${link("/devtools", "Devtools")}`)}<div class="sv-tabs4">${groups.map(({ group, tabs }) => `<div><h3>${escapeHtml(group)}</h3><ul>${tabs.map((tab) => `<li>${escapeHtml(tab)}</li>`).join("")}</ul></div>`).join("")}</div><p class="sv-lead">A coding agent reads the same errors, logs and routes from the running server, over MCP. ${link("/ai-and-editors", "AI and editors")}</p><div class="sv-line">${command(agent)}</div>`,
  )

const questions = (version: string): [question: string, answer: string][] => [
  [
    "What do I need on my machine?",
    "Bun 1.5 or newer. The built server runs on Bun, on Node 26 or newer, and on the hosts above.",
  ],
  ["Is it ready?", `The version is ${version}. The ${link("/changelog", "changelog")} says what changed.`],
  [
    "What does it install?",
    "The core has no dependencies. Your app installs its UI library and that library's compiler.",
  ],
  [
    "Do I need Hamur UI?",
    `No. <a href="${UI_URL}">Hamur UI</a> is a separate library, and it works without this server too.`,
  ],
]

const more = ({ version }: HomeSource): string =>
  block(
    `<div class="sv-two"><div><h2 id="questions-t">Before you start</h2><div class="sv-ask-list">${questions(version)
      .map(
        ([question, answer]) => `<details class="u-details"><summary>${question}</summary><p>${answer}</p></details>`,
      )
      .join("")}</div></div>
<div><h2>Sponsors</h2><ul class="sv-faces">${SPONSORS.sponsors.map(({ login, name, avatar }) => `<li><a href="https://github.com/${escapeHtml(login)}" title="${escapeHtml(name)}"><img src="${href(avatar)}" alt="${escapeHtml(name)}" width="56" height="56" loading="lazy"></a></li>`).join("")}</ul><p><a class="u-btn" data-variant="primary" href="${SPONSOR.url}">Become a sponsor</a></p><p class="sv-runs">Our tests run on</p><a class="sv-ns" href="${escapeHtml(NAMESPACE_URL)}" aria-label="Namespace">${namespaceMark("sponsor-mark")}</a></div></div>`,
    'id="sponsors" aria-labelledby="questions-t"',
  )

const close = ({ init, libraries: list }: HomeSource): string =>
  `<section class="sv-close" aria-labelledby="close-t"><h2 id="close-t">Make your first page</h2>${caps(
    "UI library",
    keys(
      "init",
      50,
      list.map(({ id, library }) => [id, library]),
    ),
  )}${command(init.split("\n")[0]!.replace(/\w+$/, list[0]!.id), { "data-init-command": true })}</section>`

export const meta = { hydrate: "islands", rules: { prerender: true } }

export default function Home(): string {
  const { data: source, error } = useAsyncData(getHome)
  if (error) throw error
  if (!source) return ""
  const title = "A full-stack web framework for Bun"
  useHead({ title, meta: [{ name: "description", content: DESCRIPTION }], script: [home] })
  useSocial(title, DESCRIPTION)
  return frame(
    [
      hero,
      libraries,
      routing,
      handlers,
      cache,
      rendering,
      data,
      realtime,
      modules,
      deploy,
      benchmarks,
      move,
      devtools,
      more,
      close,
    ]
      .map((write) => write(source))
      .join("\n"),
  )
}
