import { island, useAsyncData, useHead } from "@hamur/adapter-html"
import { getHome } from "#server"
import { pickerPath } from "@hamur/migrate-site/data/choices"
import { APPS, PLUGINS, SITE_URL, factsOf, titleOf } from "@hamur/migrate-site/data/frameworks"
import { appPrompt } from "@hamur/migrate-site/data/prompt"
import type { HomeSource } from "../../build/home-source.ts"
import { SPONSOR } from "../../lib/brand.ts"
import { highlight, outputTree, pre } from "../../lib/code.ts"
import { attribute, escapeHtml } from "../../lib/html.ts"
import { NAMESPACE_MARK } from "../../lib/namespace-mark.ts"
import { link } from "../../lib/nav.ts"
import { moduleObject, object } from "../../lib/objects.ts"
import type { ObjectName } from "../../lib/objects.ts"
import { GITHUB_URL } from "../../lib/shell.ts"
import { useSocial } from "../../lib/social.ts"
import { SPONSORS } from "../../lib/sponsors-data.ts"
import home from "../components/home.ts?script"
import Demos from "../islands/Demos.ts"
import { moduleSetup } from "../utils/module-setup.ts"
import "../styles/home.css"

const DESCRIPTION =
  "A full-stack web framework for Bun: zero dependencies, one core for React, Vue, Preact, Svelte, Solid, Angular and plain HTML, built for Bun, Node, Workers and static hosts."

/** The request line under a demo; `code` is the status it starts with. */
const status = (code: number, name = "status"): string =>
  `<b class="stat ${code < 400 ? "ok" : "bad"}" data-${name}>${code}</b>`

const sheet = (name: string, code: string, label: string, note = "", language = "ts"): string =>
  `<div class="sheet"><p class="fname"><code>${escapeHtml(name)}</code>${note ? `<span>${note}</span>` : ""}</p>${pre(code, language, label)}</div>`

const tab = (panel: string, chosen: boolean, label: string, attributes = ""): string =>
  `<button type="button" role="tab" id="${panel}-tab" aria-controls="${panel}" aria-selected="${chosen}"${chosen ? "" : ' tabindex="-1"'}${attributes}>${escapeHtml(label)}</button>`

function start(init: string, main: string): string {
  const [command = init, flag] = init.split(/ (?=--framework)/)
  return `<div class="acts">${link("/getting-started", main, { class: "btn main" })}<span class="cmd"><code data-init>${escapeHtml(command)} <span>${escapeHtml(flag ?? "")}</span></code><button type="button" data-copy>Copy</button></span></div>`
}

const hero = ({ init, libraries, handler }: HomeSource): string => `<div class="first" id="overview">
<section class="hero" aria-labelledby="hero-title">
<div class="wrap head"><h1 id="hero-title">Write a file. Get&nbsp;a&nbsp;page.</h1><p class="lead">Hamur is a full-stack web framework for Bun. Pages, data and server code live in one project, and you write the pages in React, Vue, Preact, Svelte, Solid, Angular or plain HTML.</p>${start(init, "Get started")}</div>
<div class="wrap bench">
<div class="pagefile" id="adapters"><div class="libs" role="tablist" aria-label="UI library">${libraries.map(({ id, library }, at) => tab(`page-${id}`, at === 0, library, ` data-framework="${id}"`)).join("")}</div>${libraries.map(({ id, library, name, code, language }, at) => `<div class="sheet" id="page-${id}" role="tabpanel" aria-labelledby="page-${id}-tab"${at ? " hidden" : ""}><p class="fname"><code>${escapeHtml(name!)}</code><span>you write this</span></p>${pre(code, language, `The page in ${library}`)}</div>`).join("")}</div>
<div class="sheet serverfile"><p class="fname"><code>server/post.ts</code><span>and this</span></p>${pre(handler, "ts", "The handler")}</div>
<div class="browser" id="answer"><p class="addr"><i></i><code>localhost:3000/blog/<b data-slug>hello</b></code></p><div class="view" aria-live="polite"><p class="nav">Home&ensp;About&ensp;Notes&ensp;Blog</p><h2>Post <span data-slug>hello</span></h2><p>Slug: <span data-slug>hello</span></p><p>Loaded at <span class="when" data-when>2026-12-22T09:00:00.000Z</span></p><p>Home</p></div></div>
</div>
<form class="line" data-demo="page"><div class="wrap"><b class="verb get">GET</b><label class="path"><span>/blog/</span><input name="slug" value="hello" maxlength="24" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Slug of the page to request"></label><button class="go">Send request</button><span class="arrow" aria-hidden="true"></span>${status(200)}<span class="mute">Switch the library: only the page file changes.</span></div></form>
</section></div>`

const PARTS: [id: string, drawing: ObjectName, name: string, where: string][] = [
  ["routing", "p-page", "Pages", "app/pages/"],
  ["handlers", "p-server", "Server", "server/index.ts"],
  ["cache", "p-cache", "Cache", "routeRules"],
  ["rendering", "p-island", "Islands", "app/islands/"],
  ["realtime", "p-realtime", "Realtime", "websocket"],
  ["data", "p-data", "Database", "server/db/"],
  ["tasks", "p-tasks", "Tasks", "server/tasks/"],
  ["storage", "p-storage", "Storage", "storage"],
  ["modules", "m-vite-compat", "Modules", "use: []"],
  ["devtools", "m-devtools", "Dev tools", "hamur dev"],
  ["move", "p-move", "Moving in", "hamur migrate"],
  ["deploy", "p-deploy", "Deploy", "--preset"],
]

const parts = (): string => `<section class="parts" aria-labelledby="parts-title"><div class="wrap">
<div class="two"><h2 id="parts-title">Twelve parts, one&nbsp;project.</h2><p>Each part is a file, a folder or one key in <code>hamur.config.ts</code>. You start with pages and add the rest when the app needs it.</p></div>
<ul class="rack">${PARTS.map(([id, drawing, name, where]) => `<li><a href="#${id}">${object(drawing)}<b>${name}</b><code>${where}</code></a></li>`).join("")}</ul>
</div></section>`

/** The files of the routing demo; `param` is the value a file reads, and a folder has no `pattern`. The order is the order a URL is matched in. */
const FILES: { name: string; level?: 1 | 2; file?: string; pattern?: string; param?: string }[] = [
  { name: "app/pages/" },
  { name: "index.tsx", file: "index.tsx", pattern: "^/$" },
  { name: "about.tsx", file: "about.tsx", pattern: "^/about$" },
  { name: "blog/", level: 1 },
  { name: "index.tsx", level: 2, file: "blog/index.tsx", pattern: "^/blog$" },
  { name: "archive.tsx", level: 2, file: "blog/archive.tsx", pattern: "^/blog/archive$" },
  { name: "[slug].tsx", level: 2, file: "blog/[slug].tsx", pattern: "^/blog/([^/]+)$", param: "slug" },
  { name: "docs/", level: 1 },
  { name: "[...path].tsx", level: 2, file: "docs/[...path].tsx", pattern: "^/docs/(.+)$", param: "path" },
  { name: "users/", level: 1 },
  { name: "[[id]].tsx", level: 2, file: "users/[[id]].tsx", pattern: "^/users(?:/([^/]+))?$", param: "id" },
  { name: "_not-found.tsx", file: "_not-found.tsx" },
]
const TRY = ["/about", "/blog/archive", "/users/5", "/docs/a/b/c", "/lost"]

const routing = (): string => `<section class="routing" id="routing" aria-labelledby="routing-title">
<div class="wrap two"><h2 id="routing-title">The file name is the&nbsp;URL.</h2><p>There is no route table to keep. Square brackets take a value from the URL, and an exact name wins over them. ${link("/routing", "Routing")}</p></div>
<form class="line" data-demo="routing"><div class="wrap"><b class="verb get">GET</b><label class="path wide"><input name="url" value="/blog/hello" maxlength="60" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="URL to look up"></label><span class="chips" role="group" aria-label="URLs to try">${TRY.map((url) => `<button type="button" data-try>${url}</button>`).join("")}</span>${status(200)}</div></form>
<div class="wrap treebox"><ul class="tree" aria-label="Files in app/pages">${FILES.map(({ name, level, file, pattern, param }) => `<li class="${[file ? "" : "dir", level === 1 ? "in" : level === 2 ? "in2" : "", file === "blog/[slug].tsx" ? "on" : ""].filter(Boolean).join(" ")}"${attribute("data-file", file)}${attribute("data-pattern", pattern)}${attribute("data-param", param)}>${name}</li>`).join("")}</ul>
<div class="found" aria-live="polite"><p>This file answers</p><p class="big"><code data-file-name>app/pages/blog/[slug].tsx</code></p><p>What the page reads from <code>useRoute()</code></p><p class="big"><code data-params>params.slug = "hello"</code></p></div></div>
</section>`

const handlers = ({
  schema,
}: HomeSource): string => `<section class="srv" id="handlers" aria-labelledby="handlers-title">
<div class="wrap cols"><div><h2 id="handlers-title">A function is an&nbsp;endpoint.</h2><p>Export it from <code>server/index.ts</code> and it is reachable. A page imports it from <code>#server</code> and gets its types; a <code>route</code> gives it a URL too. The schema runs first, so a wrong request never reaches your code.</p><p>${link("/server", "Server")}, ${link("/graphql", "GraphQL")}, ${link("/mcp", "MCP")}</p></div>${sheet("server/post-rename.ts", schema, "A handler with a schema")}</div>
<form class="line" data-demo="handler"><div class="wrap"><b class="verb patch">PATCH</b><code class="fixed">/api/posts/1</code><label class="path wide"><span>title</span><input name="title" value="Hello, Hamur" maxlength="60" autocomplete="off" aria-label="New title"></label><button class="go">Send request</button><button type="button" class="ghost" data-empty>Send it empty</button>${status(200)}</div></form>
<div class="wrap"><pre class="answer" aria-live="polite" tabindex="0" aria-label="The answer"><code data-answer>{
  "id": 1,
  "title": "Hello, Hamur"
}</code></pre></div>
</section>`

const logLine = (state: string): string =>
  `<li>GET /blog/hello <b>200</b> <span>x-hamur-cache:</span> <em class="${state.toLowerCase()}">${state}</em></li>`

const cache = ({
  cacheRule,
}: HomeSource): string => `<section class="cache night" id="cache" aria-labelledby="cache-title"><div class="wrap cols">
<div><h2 id="cache-title">Render once, answer&nbsp;many.</h2><p>One rule keeps the answer for ten minutes. After that the next reader still gets it at once, while Hamur renders a new one behind it. When the text changes, your code drops it by path or by tag.</p><pre class="rule" tabindex="0" aria-label="The route rule"><code>${highlight(cacheRule, "ts")}</code></pre><p>${link("/caching-and-isr", "Caching and ISR")}</p></div>
<div class="play" data-demo="cache"><div class="piles"><div><p><b data-rendered>1</b> rendered</p><div class="pile" data-pile="rendered" aria-hidden="true"><i></i></div></div><div><p><b data-answered>4</b> answered</p><div class="pile" data-pile="answered" aria-hidden="true"><i></i><i></i><i></i><i></i></div></div></div>
<div class="acts"><button type="button" class="btn main" data-cache="ask">Ask for /blog/hello</button><button type="button" class="btn" data-cache="wait">Let 11 minutes pass</button><button type="button" class="btn" data-cache="change">Change the post</button></div>
<ol class="log" data-log aria-live="polite" aria-label="Request log">${["MISS", "HIT", "HIT", "HIT"].map(logLine).join("")}</ol>
<p class="fine"><code>hamur dev</code> sends this header. A build leaves it off until you turn it on.</p></div>
</div></section>`

const MODES: { id: string; name: string; line: string; answers: string; ships: string; runs: string }[] = [
  {
    id: "ssr",
    name: "Server-rendered",
    line: "no line, the default",
    answers: "rendered HTML",
    ships: "the app entry and the page chunks",
    runs: "The whole page does.",
  },
  {
    id: "islands",
    name: "Island page",
    line: 'meta = { hydrate: "islands" }',
    answers: "HTML with <hamur-island> elements",
    ships: "the island runtime and the islands it uses",
    runs: "Only the button does. Press it.",
  },
  {
    id: "free",
    name: "Script-free",
    line: "meta = { scripts: false }",
    answers: "HTML, sent whole",
    ships: "no script of Hamur's",
    runs: "None does. The button stays still.",
  },
  {
    id: "pre",
    name: "Prerendered",
    line: "meta = { rules: { prerender: true } }",
    answers: "a file written at build",
    ships: "the same as a server-rendered page",
    runs: "The whole page does.",
  },
  {
    id: "spa",
    name: "Single-page app",
    line: "meta = { ssr: false }",
    answers: "the shell; the browser renders the page",
    ships: "the same as a server-rendered page",
    runs: "The whole page does, and it is empty until then.",
  },
]

function rendering(): string {
  const chosen = MODES[1]!
  const options = MODES.map(
    (mode) =>
      `<label><input type="radio" name="mode" value="${mode.id}"${mode === chosen ? " checked" : ""}${attribute("data-answers", mode.answers)}${attribute("data-ships", mode.ships)}${attribute("data-runs", mode.runs)}><span><b>${mode.name}</b><code>${escapeHtml(mode.line)}</code></span></label>`,
  )
  return `<section class="render" id="rendering" aria-labelledby="rendering-title">
<div class="wrap two"><h2 id="rendering-title">Ship only the script a&nbsp;page&nbsp;needs.</h2><p>Each page chooses for itself, with one line. These are five of the ten modes. ${link("/rendering-modes", "All rendering modes")}</p></div>
<div class="wrap modes" data-demo="modes"><fieldset class="opts"><legend class="sr">Rendering mode</legend>${options.join("")}</fieldset>
<div class="paper" data-mode="${chosen.id}"><div class="blk h" data-mode-name>${chosen.name}</div><div class="blk t" aria-hidden="true"><i></i><i></i><i></i></div><div class="blk b"><button type="button" data-likes>Likes 2</button></div></div>
<dl class="ships" aria-live="polite"><dt>The server answers</dt><dd data-says="answers">${escapeHtml(chosen.answers)}</dd><dt>The document ships</dt><dd data-says="ships">${escapeHtml(chosen.ships)}</dd><dt>Yellow parts run script</dt><dd data-says="runs">${escapeHtml(chosen.runs)}</dd></dl></div>
</section>`
}

const chatWindow = (name: string): string =>
  `<form class="browser chat" data-chat="${name}"><p class="addr"><i></i><code>localhost:3000/?room=lobby</code></p><ol data-messages aria-label="Messages in ${name}'s window"><li><b>Grace</b> Is the new page up?</li><li><b>Ada</b> Yes, at /blog/hello.</li></ol><label><span class="sr">Message from ${name}</span><input name="text" maxlength="500" placeholder="Write as ${name}" autocomplete="off"></label><button>Send</button></form>`

const realtime = ({
  socket,
}: HomeSource): string => `<section class="room" id="realtime" aria-labelledby="realtime-title">
<div class="wrap two"><h2 id="realtime-title">Send once, reach the&nbsp;room.</h2><p>A WebSocket is a handler too. Write in either window and both show the message. It runs on Bun, Node and Cloudflare. ${link("/realtime", "Realtime")}</p></div>
<div class="wrap talk">${chatWindow("Ada")}${sheet("server/chat.ts", socket, "The socket's hooks", "from the chat example")}${chatWindow("Grace")}</div>
<div class="line"><div class="wrap"><b class="verb ws">GET</b><code class="fixed">/api/chat/lobby</code>${status(101)}<span class="mute" data-sent>Two peers, one topic: lobby</span></div></div>
</section>`

const row = (id: number | "", title: string): string =>
  `<tr data-row="${id}"><td>${id}</td><td>${title}</td><td><input type="checkbox" aria-label="Done: ${title}"></td><td><button type="button" class="del" aria-label="Delete: ${title}">Delete</button></td></tr>`

const keep = ({
  schedule,
  storage,
}: HomeSource): string => `<section class="keep" id="data" aria-labelledby="data-title">
<div class="wrap two"><h2 id="data-title">Store rows. Run&nbsp;night&nbsp;jobs.</h2><p>The database is a module. The schedule and the storage are two keys in <code>hamur.config.ts</code>. ${link("/database", "Database")}, ${link("/tasks", "Tasks")}, ${link("/storage-and-cache", "Storage")}</p></div>
<div class="wrap store"><form class="table" data-demo="rows"><p class="fname"><code>todos</code><span>server/db/migrations/0001_init.sql</span></p><table><thead><tr><th>id</th><th>title</th><th>done</th><th><span class="sr">Delete</span></th></tr></thead><tbody>${["Read the docs", "Run a migration", "Ship it"].map((title, at) => row(at + 1, title)).join("")}</tbody></table><template>${row("", "")}</template>
<div class="add"><input name="title" maxlength="200" placeholder="Add a row" aria-label="Title of the new to-do" autocomplete="off"><button class="btn main">Add</button></div>
<p class="sql" aria-live="polite"><b data-verb>GET</b> <code data-url>/api/todos</code> <b data-row-status>200</b><code class="q" data-sql>select * from todos order by id</code></p></form>
<div class="beside"><fieldset class="cron" id="tasks"><legend>${object("p-tasks")}<code>scheduledTasks</code></legend>${schedule.map(({ cron, tasks }, at) => `<label><input type="radio" name="cron" value="${escapeHtml(cron)}"${at === 1 ? " checked" : ""}><span><code>"${escapeHtml(cron)}"</code> ${escapeHtml(tasks)}</span></label>`).join("")}<p>Next runs, in UTC</p><ol data-runs aria-live="polite"></ol></fieldset>
<div class="mounts" id="storage"><p>${object("p-storage")}<code>storage</code></p><pre tabindex="0" aria-label="Storage mounts"><code>${highlight(storage, "ts")}</code></pre></div></div></div>
</section>`

const PICKED = ["auth", "db", "i18n"]

function modules({ modules: list }: HomeSource): string {
  const picker = list.map(
    ({ name, description, options, kind, react }) =>
      `<li><button type="button" class="mod" aria-pressed="${PICKED.includes(name)}" data-module="${name}" data-kind="${kind}"${attribute("data-options", options)}${react ? " data-react" : ""}>${moduleObject(name)}<b>${name}</b><span>${escapeHtml(description)}</span></button></li>`,
  )
  const setup = moduleSetup(
    list.filter(({ name }) => PICKED.includes(name)).map((entry) => ({ ...entry, options: entry.options ?? "" })),
  )
  return `<section class="mods" id="modules" aria-labelledby="modules-title">
<div class="wrap two"><h2 id="modules-title">Add a module by&nbsp;name.</h2><p>These ${list.length} packages are released with every Hamur, at the same version. Pick some: the command and the config follow. ${link("/module-list", "Module list")}</p></div>
<div class="wrap pick" data-demo="modules"><ul class="grid">${picker.join("")}</ul>
<div class="result"><div class="term"><p><code data-setup="command">${setup.command}</code><button type="button" data-copy>Copy</button></p><p class="out" data-setup="output" aria-live="polite">${setup.output}</p></div>
<div class="sheet"><p class="fname"><code>hamur.config.ts</code></p><pre tabindex="0" aria-label="The config with the chosen modules"><code data-setup="config">${setup.config}</code></pre></div></div></div>
</section>`
}

const TABS: [string, string][] = [
  ["App", "Overview, Pages, Payload and state, Config"],
  ["Server", "Server routes, Storage, Assets, Tasks, Authorization"],
  ["Performance", "Timeline, Analyze, Plugins, Modules"],
  ["Debug", "Inspect, Terminals and logs, Audit, SEO"],
]

const devtools =
  (): string => `<section class="dev" id="devtools" aria-labelledby="devtools-title"><div class="wrap cols">
<div><h2 id="devtools-title">See inside while you&nbsp;build.</h2><p>Save a file and the browser shows it. The panel opens over your page and shows what the app is made of. It never reaches a build.</p><p class="keys" role="img" aria-label="Shift, Alt and D open the panel"><kbd>Shift</kbd><kbd>Alt</kbd><kbd>D</kbd></p><p>${link("/devtools", "Devtools")}, ${link("/dev-server", "Dev server")}, ${link("/ai-and-editors", "AI and editors")}</p></div>
<div><div class="term"><p><code>bun run dev</code></p><p class="out">[hamur] Local: http://localhost:3000/<br>[hamur] GET /about 200 3.1ms</p></div><dl class="tabs">${TABS.map(([group, tabs]) => `<div><dt>${group}</dt><dd>${tabs}</dd></div>`).join("")}</dl><p>A coding agent reads the same errors, logs and routes from the running server, over MCP.</p></div>
</div></section>`

function move(): string {
  const [first] = APPS
  const choice = { from: first!.id }
  const ways: [id: string, name: string][] = [
    ["prompt", "Any agent"],
    ...PLUGINS.map(({ agent }): [string, string] => [agent.toLowerCase().replaceAll(" ", "-"), agent]),
  ]
  return `<section class="move" id="move" aria-labelledby="move-title">
<div class="wrap two"><h2 id="move-title">Bring the app you&nbsp;have.</h2><p>Press what it runs on and copy the prompt. Your coding agent moves the app, on a new branch. ${link("/migration", "Migration guides")}</p></div>
<div class="wrap moving" data-demo="move"><div class="from" role="group" aria-label="Your app runs on">${APPS.map(({ id, name }, at) => `<button type="button" data-from="${id}" aria-pressed="${at === 0}">${escapeHtml(name)}</button>`).join("")}<p aria-live="polite"><b data-move-title>${escapeHtml(titleOf(first!))}</b><br><span data-move-facts>${escapeHtml(factsOf(first!))}</span></p></div>
<div class="how"><div role="tablist" class="seg" aria-label="How to move">${ways.map(([id, name], at) => tab(`move-${id}`, at === 0, name)).join("")}</div>
<div class="term long" id="move-prompt" role="tabpanel" aria-labelledby="move-prompt-tab"><pre tabindex="0" role="region" aria-label="The prompt"><code data-move-prompt>${escapeHtml(appPrompt(choice))}</code></pre><button type="button" class="big" data-copy>Copy the prompt</button></div>
${PLUGINS.map(({ commands }, at) => `<div class="term" id="move-${ways[at + 1]![0]}" role="tabpanel" aria-labelledby="move-${ways[at + 1]![0]}-tab" hidden><pre><code>${escapeHtml(commands.join("\n"))}</code></pre><button type="button" data-copy>Copy</button></div>`).join("\n")}
<p><a href="${SITE_URL}${pickerPath(choice)}" data-move-more>Choose the host, or go part by part</a></p></div></div>
</section>`
}

function deploy({ presets, presetStates }: HomeSource): string {
  const counted = (state: string) => presetStates.filter((preset) => preset.state === state).length
  return `<section class="ship" id="deploy" aria-labelledby="deploy-title">
<div class="wrap two"><h2 id="deploy-title">Change one flag, change&nbsp;the&nbsp;host.</h2><p>A preset shapes the build for one platform. The app stays as it is, and on many hosts Hamur finds the preset by itself. ${link("/deploy", "Deploy")}</p></div>
<div class="wrap"><div role="tablist" class="seg" aria-label="Preset">${presets.map(({ id, name }, at) => tab(`output-${id}`, at === 0, name)).join("")}</div>
${presets.map(({ id, command, output }, at) => `<div class="folder" id="output-${id}" role="tabpanel" aria-labelledby="output-${id}-tab"${at ? " hidden" : ""}><pre class="dcmd" tabindex="0" aria-label="Build and run"><code>${escapeHtml(command)}</code></pre>${outputTree(output)}</div>`).join("")}
<h3>All ${presetStates.length} presets</h3>
<ul class="names">${presetStates.map(({ id, state }) => `<li class="${state}">${link(`/deploy/presets/${id}`, id)}</li>`).join("")}</ul>
<p class="keyline"><span class="deployed">Filled</span> ${counted("deployed")} are deployed to the platform every night. <span class="held">Dashed</span> ${counted("held")} wait until their platform offers a stable Node 26.</p></div>
</section>`
}

const PRINCIPLES: [string, string][] = [
  [
    "Zero dependencies",
    "Every published package has none. Your app installs its UI library and that library's compiler.",
  ],
  ["Web standards", "Request, Response, ReadableStream and URL. ES modules only."],
  ["Neutral core", "The core never imports a UI library. Every adapter passes the same tests."],
  [
    "Bun builds, more runs",
    "You need Bun 1.5 to develop. The output runs on Bun, Node 26 or newer, Cloudflare Workers and static hosts.",
  ],
  ["Familiar names", "A Nuxt user recognises the folders and the names."],
]

const principles = ({
  figures,
}: HomeSource): string => `<section class="hold" id="principles" aria-labelledby="principles-title"><div class="wrap cols">
<div><h2 id="principles-title">No packages under&nbsp;it.</h2><dl class="rules">${PRINCIPLES.map(([name, text]) => `<div><dt>${name}</dt><dd>${text}</dd></div>`).join("")}</dl></div>
<div class="nums"><p><b>${figures.build}</b>to build a small React app</p><p><b>${figures.start}</b>from start to the first page</p><p><b>${figures.pages}</b>server-rendered home pages a second</p><p class="fine">Our own run on ${figures.run}. <a href="${GITHUB_URL}/blob/main/bench/README.md" rel="noreferrer">Every table and how it is measured</a></p></div>
</div></section>`

const sponsors = (): string => `<section class="spon" id="sponsors" aria-labelledby="sponsors-title"><div class="wrap">
<div class="two"><h2 id="sponsors-title">Sponsors</h2><p>Sponsoring keeps it built in the open. ${escapeHtml(SPONSOR.thanks)}</p></div>
<ul class="faces">${SPONSORS.sponsors.map(({ login, name, avatar }) => `<li><a href="https://github.com/${escapeHtml(login)}" rel="noreferrer"><img src="${escapeHtml(avatar)}" alt="" width="44" height="44" loading="lazy">${escapeHtml(name)}</a></li>`).join("")}</ul>
<div class="acts"><a class="btn main" href="${SPONSOR.url}" rel="noreferrer">Become a sponsor</a><a class="btn" href="${GITHUB_URL}/issues" rel="noreferrer">Share feedback</a><a class="ci" href="https://namespace.so/?utm_source=oss&amp;utm_campaign=hamur" rel="noreferrer" aria-label="CI runs on Namespace">CI runs on ${NAMESPACE_MARK}</a></div>
</div></section>`

const end = ({
  init,
}: HomeSource): string => `<section class="end" aria-labelledby="end-title"><div class="wrap"><div><h2 id="end-title">Start with one&nbsp;file.</h2><p>You need Bun 1.5 or newer. The first page takes five minutes.</p>${start(init, "Get started")}</div><div class="stand" aria-hidden="true">${object("p-page")}${object("p-server")}${object("p-move")}</div></div>
<div class="line"><div class="wrap"><b class="verb get">GET</b><code class="fixed">/getting-started</code>${status(200)}</div></div></section>`

export const meta = { hydrate: "islands", rules: { prerender: true } }

export default function Home(): string {
  const { data, error } = useAsyncData(getHome)
  if (error) throw error
  if (!data) return ""
  const title = "A full-stack web framework for Bun"
  useHead({ title, meta: [{ name: "description", content: DESCRIPTION }], script: [home] })
  useSocial(title, DESCRIPTION)
  const sections = [
    hero,
    parts,
    routing,
    handlers,
    cache,
    rendering,
    realtime,
    keep,
    modules,
    devtools,
    move,
    deploy,
    principles,
    sponsors,
    end,
  ]
  return `<main id="main" class="home" tabindex="-1">${sections.map((section) => section(data)).join("\n")}</main>${island(Demos, {}, { on: "idle" })}`
}
