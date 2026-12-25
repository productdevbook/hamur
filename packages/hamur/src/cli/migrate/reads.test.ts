import { afterAll, describe, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { pathFile, readDoor } from "../../build/door.ts"
import { parseDefinitions } from "../../build/functions.ts"
import { pageEntriesOf } from "../../scan/page-entries.ts"
import { pageReadsOf } from "../../scan/page-reads.ts"
import { checkPlan, writePlan } from "./engine.ts"
import { planReads, withReads, type AppPlaces } from "./reads.ts"

type Files = Record<string, string>

const made: string[] = []

afterAll(async () => {
  for (const dir of made) await rm(dir, { recursive: true, force: true })
})

async function tree(files: Files): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-reads-"))
  made.push(dir)
  for (const [path, text] of Object.entries(files)) {
    await mkdir(dirname(join(dir, path)), { recursive: true })
    await writeFile(join(dir, path), text)
  }
  return dir
}

const PLACES: AppPlaces = {
  srcDir: "app",
  serverDir: "server",
  pagesDirs: ["app/pages"],
  layoutsDir: "app/layouts",
  roots: ["app", "server"],
  skip: [],
}

/** What the plan leaves in each file it touches, `null` for one it deletes, and its lines. */
async function planned(files: Files, places: Partial<AppPlaces> = {}) {
  const dir = await tree(files)
  const plan = await planReads(dir, { ...PLACES, ...places })
  const lines = (rows: typeof plan.left) =>
    rows.map(({ path, line, kind, reason }) => `${path}:${line} ${kind}: ${reason}`)
  return {
    dir,
    plan,
    after: Object.fromEntries(plan.changes.map(({ path, after, remove }) => [path, remove ? null : after])),
    review: lines(plan.review),
    left: lines(plan.left),
  }
}

/** Reads the written app as the build does, its door with the handlers and the reads and entries of its pages. */
async function scan(dir: string, pages: string[]): Promise<string[]> {
  const door = join(dir, "server/index.ts")
  const handlers = existsSync(door)
    ? readDoor(door, {
        owner: "#server",
        shown: (path) => path,
        foreign: () => undefined,
        file: (specifier, from) => pathFile(join(from, "..", specifier)) ?? join(from, "..", specifier),
      })
    : []
  for (const { file, local } of handlers) parseDefinitions(await readFile(file, "utf8"), file, [local])
  const names = handlers.map(({ name }) => name)
  for (const page of pages) {
    const text = await readFile(join(dir, page), "utf8")
    pageEntriesOf(page, text, page)
    for (const name of Object.keys(pageReadsOf(page, text, page) ?? {})) {
      const fn = new RegExp(`\\b${name}: read\\((\\w+)`).exec(text)?.[1]
      expect(names).toContain(fn!)
    }
  }
  return names
}

const SERVER: Files = {
  "server/index.ts": `export { getPost, listPosts } from "./posts.ts"
export { getUser } from "./user.ts"
export { addPost } from "./add-post.ts"
`,
  "server/posts.ts": `import { defineHandler, std } from "hamur/server"

export const getPost = defineHandler({
  method: "GET",
  input: std.object({ id: std.string(), view: std.optional(std.string()) }),
  handler: ({ id }) => ({ id, title: "Hi" }),
})

export const listPosts = defineHandler({ method: "GET", handler: () => [{ id: "1" }] })
`,
  "server/user.ts": `import { defineHandler } from "hamur/server"

export const getUser = defineHandler({ method: "GET", handler: () => ({ name: "Ada" }) })
`,
  "server/add-post.ts": `import { defineHandler } from "hamur/server"

export const addPost = defineHandler({ handler: () => ({ ok: true }) })
`,
}

const WRITTEN: Array<{ name: string; files: Files; after: Record<string, string | null>; review: string[] }> = [
  {
    name: "one handler, returned",
    files: {
      "app/pages/posts/[id].load.ts": `import { getPost } from "#server"
import type { Route } from "./+types/[id]"

export const load = (({ params }) => getPost({ id: params.id })) satisfies Route.Load
`,
      "app/pages/posts/[id].tsx": `import { useData } from "@hamur/adapter-react"
import type { Route } from "./+types/[id]"

export default function Page() {
  const data = useData<Route.LoadData>()
  return <p>{data.title}</p>
}
`,
    },
    after: {
      "app/pages/posts/[id].tsx": `import { useData, param, read } from "@hamur/adapter-react"
import { getPost } from "#server"

export const reads = { post: read(getPost, { id: param("id") }) }

export default function Page() {
  const { post: data } = useData(reads)
  return <p>{data.title}</p>
}
`,
      "app/pages/posts/[id].load.ts": null,
    },
    review: [],
  },
  {
    name: "one handler, wrapped",
    files: {
      "app/pages/posts/index.load.ts": `import type { Load } from "hamur/app"
import { listPosts } from "#server"

export const load = (async () => ({ posts: await listPosts() })) satisfies Load
`,
      "app/pages/posts/index.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { posts } = useData<{ posts: Array<{ id: string }> }>()
  return <p>{posts.length}</p>
}
`,
    },
    after: {
      "app/pages/posts/index.tsx": `import { useData, read } from "@hamur/adapter-react"
import { listPosts } from "#server"

export const reads = { posts: read(listPosts) }

export default function Page() {
  const { posts } = useData(reads)
  return <p>{posts.length}</p>
}
`,
      "app/pages/posts/index.load.ts": null,
    },
    review: [],
  },
  {
    name: "params and the query as input, with casts and a literal",
    files: {
      "app/pages/posts/[id].load.ts": `import type { LoadContext } from "hamur/app"
import { getPost } from "#server"

export const searchKeys = ["view"]

export async function load(ctx: LoadContext) {
  return { post: await getPost({ id: String(ctx.params.id), view: ctx.query.view as string }) }
}
`,
      "app/pages/posts/[id].tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { post } = useData()
  return <p>{post.title}</p>
}
`,
    },
    after: {
      "app/pages/posts/[id].tsx": `import { useData, param, read, searchParam } from "@hamur/adapter-react"
import { getPost } from "#server"

export const reads = { post: read(getPost, { id: param("id"), view: searchParam("view") }) }

export default function Page() {
  const { post } = useData(reads)
  return <p>{post.title}</p>
}
`,
      "app/pages/posts/[id].load.ts": null,
    },
    review: [],
  },
  {
    name: "one handler plus logic",
    files: {
      "app/pages/posts/[id].load.ts": `import { notFound, type Load } from "hamur/app"
import { getUser, listPosts } from "#server"
import type { Theme } from "../../theme.ts"

/** What the page shows. */
export interface PostData {
  id: string
  theme: Theme
}

const THEMES: Theme[] = ["light", "dark"]

// Only the reader's own post.
export const load = (async ({ params, query }): Promise<PostData> => {
  const user = await getUser()
  if (!user) notFound("No such reader")
  const post = (await listPosts()).find(({ id }) => id === params.id)
  if (!post) notFound("No such post")
  return { id: post.id, theme: THEMES.find((name) => name === query.theme) ?? "light" }
}) satisfies Load
`,
      "app/pages/posts/[id].tsx": `import { useData } from "@hamur/adapter-react"
import { Post } from "../../components/Post.tsx"
import type { PostData } from "./[id].load.ts"

export default function Page() {
  const { id, theme } = useData<PostData>()
  return <Post id={id} theme={theme} />
}
`,
      "app/components/Post.tsx": `import type { PostData } from "../pages/posts/[id].load.ts"

export const Post = ({ id, theme }: PostData) => <p className={theme}>{id}</p>
`,
      "app/theme.ts": `export type Theme = "light" | "dark"
`,
    },
    after: {
      "server/pages/posts/[id].ts": `import { defineHandler, std } from "hamur/server"
import { notFound } from "hamur/app"
import type { Theme } from "../../../app/theme.ts"
import { getUser } from "../../user.ts"
import { listPosts } from "../../posts.ts"

/** What the page shows. */
export interface PostData {
  id: string
  theme: Theme
}

const THEMES: Theme[] = ["light", "dark"]

// Only the reader's own post.
export const loadPostsId = defineHandler({
  method: "GET",
  input: std.object({ params: std.object({ id: std.string() }), query: std.object({ theme: std.optional(std.string()) }) }),
  handler: async ({ params, query }): Promise<PostData> => {
    const user = await getUser()
    if (!user) notFound("No such reader")
    const post = (await listPosts()).find(({ id }) => id === params.id)
    if (!post) notFound("No such post")
    return { id: post.id, theme: THEMES.find((name) => name === query.theme) ?? "light" }
  },
})
`,
      "app/components/Post.tsx": `import type { PostData } from "../../server/pages/posts/[id].ts"

export const Post = ({ id, theme }: PostData) => <p className={theme}>{id}</p>
`,
      "app/pages/posts/[id].tsx": `import { useData, param, read, searchParam } from "@hamur/adapter-react"
import { Post } from "../../components/Post.tsx"
import { loadPostsId } from "#server"

export const reads = {
  postsId: read(loadPostsId, { params: { id: param("id") }, query: { theme: searchParam("theme") } }),
}

export default function Page() {
  const { postsId: { id, theme } } = useData(reads)
  return <Post id={id} theme={theme} />
}
`,
      "server/index.ts": `export { getPost, listPosts } from "./posts.ts"
export { getUser } from "./user.ts"
export { addPost } from "./add-post.ts"
export { loadPostsId } from "./pages/posts/[id].ts"
`,
      "app/pages/posts/[id].load.ts": null,
    },
    review: [
      "server/pages/posts/[id].ts:1 logic: its body is a handler now, which runs on the server also after a link and has an address of its own: check what it answers to a caller that is not the page; a repeated query key (theme) was a list and is a 400 now",
    ],
  },
  {
    name: "a timer of its own",
    files: {
      "app/pages/slow.load.ts": `export async function load() {
  await new Promise((resolve) => setTimeout(resolve, 10))
  return { ready: true }
}
`,
      "app/pages/slow.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{String(data.ready)}</p>
}
`,
    },
    after: {
      "server/pages/slow.ts": `import { defineHandler } from "hamur/server"

export const loadSlow = defineHandler({
  method: "GET",
  handler: async () => {
    await new Promise((resolve) => setTimeout(resolve, 10))
    return { ready: true }
  },
})
`,
      "app/pages/slow.tsx": `import { useData, read } from "@hamur/adapter-react"
import { loadSlow } from "#server"

export const reads = { slow: read(loadSlow) }

export default function Page() {
  const { slow: data } = useData(reads)
  return <p>{String(data.ready)}</p>
}
`,
      "server/index.ts": `export { getPost, listPosts } from "./posts.ts"
export { getUser } from "./user.ts"
export { addPost } from "./add-post.ts"
export { loadSlow } from "./pages/slow.ts"
`,
      "app/pages/slow.load.ts": null,
    },
    review: [
      "server/pages/slow.ts:1 local: its body is a handler now, which runs on the server also after a link and has an address of its own: check what it answers to a caller that is not the page",
    ],
  },
  {
    name: "an HTTP error of its own",
    files: {
      "app/pages/shop/[id].load.ts": `import { notFound } from "hamur/app"

export const load = () => notFound()
`,
      "app/pages/shop/[id].tsx": `export default function Shop() {
  return <h1>Shop</h1>
}
`,
    },
    after: {
      "server/pages/shop/[id].ts": `import { defineHandler } from "hamur/server"
import { notFound } from "hamur/app"

export const loadShopId = defineHandler({
  method: "GET",
  handler: () => notFound(),
})
`,
      "app/pages/shop/[id].tsx": `import { loadShopId } from "#server"
import { read } from "hamur/app"

export const reads = { shopId: read(loadShopId) }

export default function Shop() {
  return <h1>Shop</h1>
}
`,
      "server/index.ts": `export { getPost, listPosts } from "./posts.ts"
export { getUser } from "./user.ts"
export { addPost } from "./add-post.ts"
export { loadShopId } from "./pages/shop/[id].ts"
`,
      "app/pages/shop/[id].load.ts": null,
    },
    review: [
      "server/pages/shop/[id].ts:1 throws: its body is a handler now, which runs on the server also after a link and has an address of its own: check what it answers to a caller that is not the page",
    ],
  },
  {
    name: "a fixed redirect",
    files: {
      "app/pages/old.load.ts": `import { redirect } from "hamur/app"

export const load = () => {
  throw redirect("/new", 301)
}
`,
      "app/pages/old.tsx": `export default function Old() {
  return <h1>Old</h1>
}
`,
    },
    after: {
      "app/pages/old.tsx": `export const meta = { redirect: { to: "/new", status: 301 } }

export default function Old() {
  return <h1>Old</h1>
}
`,
      "app/pages/old.load.ts": null,
    },
    review: [
      "app/pages/old.tsx:1 throws: the redirect is meta.redirect now, which answers before the middleware of the page, and a link to the page loads a document",
    ],
  },
  {
    name: "a promise left unawaited, with a guard before it",
    files: {
      "app/pages/account.load.ts": `import { redirect, type Load } from "hamur/app"
import { getUser, listPosts } from "#server"

export const load = (async () => {
  const user = await getUser()
  if (!user) throw redirect("/login")
  return { user, posts: listPosts() }
}) satisfies Load
`,
      "app/pages/account.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { user, posts } = useData()
  return <List name={user.name} posts={posts} />
}
`,
    },
    after: {
      "server/pages/account.ts": `import { defineHandler } from "hamur/server"
import { redirect } from "hamur/app"
import { getUser } from "../user.ts"
import { listPosts } from "../posts.ts"

export const loadAccount = defineHandler({
  method: "GET",
  handler: async () => {
    const user = await getUser()
    if (!user) throw redirect("/login")
    return { user }
  },
})

export const loadAccountPosts = defineHandler({
  method: "GET",
  handler: async () => {
    const user = await getUser()
    if (!user) throw redirect("/login")
    return listPosts()
  },
})
`,
      "app/pages/account.tsx": `import { useData, read } from "@hamur/adapter-react"
import { loadAccount, loadAccountPosts } from "#server"

export const reads = { account: read(loadAccount), posts: read(loadAccountPosts, undefined, { lazy: true }) }

export default function Page() {
  const { account: { user }, posts } = useData(reads)
  return <List name={user.name} posts={posts} />
}
`,
      "server/index.ts": `export { getPost, listPosts } from "./posts.ts"
export { getUser } from "./user.ts"
export { addPost } from "./add-post.ts"
export { loadAccount, loadAccountPosts } from "./pages/account.ts"
`,
      "app/pages/account.load.ts": null,
    },
    review: [
      "server/pages/account.ts:1 logic: posts is a lazy read, and what ran before the promise runs in its handler too; its body is a handler now, which runs on the server also after a link and has an address of its own: check what it answers to a caller that is not the page",
    ],
  },
  {
    name: "a promise left unawaited, beside an awaited call",
    files: {
      "app/pages/account.load.ts": `import { getUser, listPosts } from "#server"

export const load = async () => ({ user: await getUser(), posts: listPosts() })
`,
      "app/pages/account.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <List name={data.user.name} posts={data.posts} />
}
`,
    },
    after: {
      "server/pages/account.ts": `import { defineHandler } from "hamur/server"
import { getUser } from "../user.ts"
import { listPosts } from "../posts.ts"

export const loadAccount = defineHandler({
  method: "GET",
  handler: async () => ({ user: await getUser() }),
})

export const loadAccountPosts = defineHandler({
  method: "GET",
  handler: async () => {
    await getUser()
    return listPosts()
  },
})
`,
      "app/pages/account.tsx": `import { useData, read } from "@hamur/adapter-react"
import { loadAccount, loadAccountPosts } from "#server"

export const reads = { account: read(loadAccount), posts: read(loadAccountPosts, undefined, { lazy: true }) }

export default function Page() {
  const loaded = useData(reads)
  const data = { ...loaded.account, posts: loaded.posts }
  return <List name={data.user.name} posts={data.posts} />
}
`,
      "server/index.ts": `export { getPost, listPosts } from "./posts.ts"
export { getUser } from "./user.ts"
export { addPost } from "./add-post.ts"
export { loadAccount, loadAccountPosts } from "./pages/account.ts"
`,
      "app/pages/account.load.ts": null,
    },
    review: [
      "server/pages/account.ts:1 logic: posts is a lazy read, and what ran before the promise runs in its handler too; its body is a handler now, which runs on the server also after a link and has an address of its own: check what it answers to a caller that is not the page",
    ],
  },
  {
    name: "a value only the promise reads",
    files: {
      "app/pages/me.load.ts": `import { getUser } from "#server"

const hello = async (name: string) => \`Hello \${name}\`

export const load = async () => {
  const user = await getUser()
  return { title: "Hi", greeting: hello(user.name) }
}
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { title, greeting } = useData()
  return <Hello title={title} greeting={greeting} />
}
`,
    },
    after: {
      "server/pages/me.ts": `import { defineHandler } from "hamur/server"
import { getUser } from "../user.ts"

const hello = async (name: string) => \`Hello \${name}\`

export const loadMe = defineHandler({
  method: "GET",
  handler: async () => {
    await getUser()
    return { title: "Hi" }
  },
})

export const loadMeGreeting = defineHandler({
  method: "GET",
  handler: async () => {
    const user = await getUser()
    return hello(user.name)
  },
})
`,
      "app/pages/me.tsx": `import { useData, read } from "@hamur/adapter-react"
import { loadMe, loadMeGreeting } from "#server"

export const reads = { me: read(loadMe), greeting: read(loadMeGreeting, undefined, { lazy: true }) }

export default function Page() {
  const { me: { title }, greeting } = useData(reads)
  return <Hello title={title} greeting={greeting} />
}
`,
      "server/index.ts": `export { getPost, listPosts } from "./posts.ts"
export { getUser } from "./user.ts"
export { addPost } from "./add-post.ts"
export { loadMe, loadMeGreeting } from "./pages/me.ts"
`,
      "app/pages/me.load.ts": null,
    },
    review: [
      "server/pages/me.ts:1 logic: greeting is a lazy read, and what ran before the promise runs in its handler too; its body is a handler now, which runs on the server also after a link and has an address of its own: check what it answers to a caller that is not the page",
    ],
  },
  {
    name: "a handler the instance script of a Svelte page calls too",
    files: {
      "app/pages/me.load.ts": `import { getUser } from "#server"

export const load = () => getUser()
`,
      "app/pages/me.svelte": `<script lang="ts">
  import { getUser } from "#server"
  import { useData } from "@hamur/adapter-svelte"

  const data = useData<{ name: string }>()
  const again = () => getUser()
</script>

<button onclick={again}>{data.value.name}</button>
`,
    },
    after: {
      "app/pages/me.svelte": `<script module lang="ts">
  import { getUser } from "#server"
  import { read } from "@hamur/adapter-svelte"

  export const reads = { user: read(getUser) }
</script>

<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"

  const loaded = useData(reads)
  const data = { get value() { return loaded.value.user } }
  const again = () => getUser()
</script>

<button onclick={again}>{data.value.name}</button>
`,
      "app/pages/me.load.ts": null,
    },
    review: [],
  },
  {
    name: "functions of the app",
    files: {
      "app/pages/guide/[slug].load.ts": `import { notFound, type Entries, type Load } from "hamur/app"
import { guideOf, guides } from "../../lib/guides"

export const searchKeys = []

export const entries = (() => guides().map((slug) => ({ slug }))) satisfies Entries
export const dynamicParams = false

export const load = (async ({ params }) => {
  const guide = await guideOf(String(params.slug))
  if (!guide) notFound("No such guide")
  return guide
}) satisfies Load
`,
      "app/pages/guide/[slug].tsx": `import { useData } from "@hamur/adapter-react"

export const meta = {
  layout: "docs",
}

export default function Page() {
  const data = useData()
  return <p>{data.title}</p>
}
`,
      "app/lib/guides.ts": `const GUIDES = ["start"]

export const guides = (): string[] => GUIDES
export async function guideOf(slug: string) {
  return GUIDES.includes(slug) ? { title: slug } : undefined
}
`,
    },
    after: {
      "server/pages/guide/[slug].ts": `import { defineHandler, std } from "hamur/server"
import { notFound } from "hamur/app"
import { guideOf, guides } from "../../../app/lib/guides"

export const listGuideSlugParams = defineHandler({
  handler: () => guides().map((slug) => ({ slug })),
})

export const loadGuideSlug = defineHandler({
  method: "GET",
  input: std.object({ slug: std.string() }),
  handler: async (params) => {
    const guide = await guideOf(String(params.slug))
    if (!guide) notFound("No such guide")
    return guide
  },
})
`,
      "app/pages/guide/[slug].tsx": `import { useData, param, read } from "@hamur/adapter-react"
import { listGuideSlugParams, loadGuideSlug } from "#server"

export const entries = listGuideSlugParams

export const reads = { guideSlug: read(loadGuideSlug, { slug: param("slug") }) }

export const meta = {
  layout: "docs",
  dynamicParams: false,
}

export default function Page() {
  const { guideSlug: data } = useData(reads)
  return <p>{data.title}</p>
}
`,
      "server/index.ts": `export { getPost, listPosts } from "./posts.ts"
export { getUser } from "./user.ts"
export { addPost } from "./add-post.ts"
export { listGuideSlugParams, loadGuideSlug } from "./pages/guide/[slug].ts"
`,
      "app/pages/guide/[slug].load.ts": null,
    },
    review: [
      "server/pages/guide/[slug].ts:1 app: entries: compare the list of the page with what the build wrote before; its body is a handler now, which runs on the server also after a link and has an address of its own: check what it answers to a caller that is not the page",
    ],
  },
  {
    name: "entries with trivial data",
    files: {
      "app/pages/docs/[name].load.ts": `export const entries = () => [{ name: "intro" }, { name: "guide" }]
export const dynamicParams = false
export const load = () => ({ title: "Docs" })
`,
      "app/pages/docs/[name].tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { title } = useData()
  return <h1>{title}</h1>
}
`,
    },
    after: {
      "server/pages/docs/[name].ts": `import { defineHandler } from "hamur/server"

export const loadDocsName = defineHandler({
  method: "GET",
  handler: () => ({ title: "Docs" }),
})
`,
      "app/pages/docs/[name].tsx": `import { useData, read } from "@hamur/adapter-react"
import { loadDocsName } from "#server"

export const meta = { dynamicParams: false }

export const entries = [{ name: "intro" }, { name: "guide" }]

export const reads = { docsName: read(loadDocsName) }

export default function Page() {
  const { docsName: { title } } = useData(reads)
  return <h1>{title}</h1>
}
`,
      "server/index.ts": `export { getPost, listPosts } from "./posts.ts"
export { getUser } from "./user.ts"
export { addPost } from "./add-post.ts"
export { loadDocsName } from "./pages/docs/[name].ts"
`,
      "app/pages/docs/[name].load.ts": null,
    },
    review: [
      "server/pages/docs/[name].ts:1 entries: entries: compare the list of the page with what the build wrote before; its body is a handler now, which runs on the server also after a link and has an address of its own: check what it answers to a caller that is not the page",
    ],
  },
  {
    name: "entries only",
    files: {
      "app/pages/posts/[id].load.ts": `import type { Entries } from "hamur/app"
import { listPosts } from "#server"

export const entries = (async () => (await listPosts()).map(({ id }) => ({ id }))) satisfies Entries
`,
      "app/pages/posts/[id].tsx": `import { useRoute } from "@hamur/adapter-react"

export default function Post() {
  return <p>{useRoute().path}</p>
}
`,
    },
    after: {
      "server/pages/posts/[id].ts": `import { defineHandler } from "hamur/server"
import { listPosts } from "../../posts.ts"

export const listPostsIdParams = defineHandler({
  handler: async () => (await listPosts()).map(({ id }) => ({ id })),
})
`,
      "app/pages/posts/[id].tsx": `import { useRoute } from "@hamur/adapter-react"
import { listPostsIdParams } from "#server"

export const entries = listPostsIdParams

export default function Post() {
  return <p>{useRoute().path}</p>
}
`,
      "server/index.ts": `export { getPost, listPosts } from "./posts.ts"
export { getUser } from "./user.ts"
export { addPost } from "./add-post.ts"
export { listPostsIdParams } from "./pages/posts/[id].ts"
`,
      "app/pages/posts/[id].load.ts": null,
    },
    review: [
      "server/pages/posts/[id].ts:1 entries: entries: compare the list of the page with what the build wrote before",
    ],
  },
  {
    name: "serialization",
    files: {
      "app/pages/big.load.ts": `import { listPosts } from "#server"

export const serialization = "never"

export const load = () => listPosts()
`,
      "app/pages/big.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const posts = useData()
  return <p>{posts.length}</p>
}
`,
    },
    after: {
      "app/pages/big.tsx": `import { useData, read } from "@hamur/adapter-react"
import { listPosts } from "#server"

export const reads = { posts: read(listPosts) }

export default function Page() {
  const { posts } = useData(reads)
  return <p>{posts.length}</p>
}
`,
      "app/pages/big.load.ts": null,
    },
    review: ["app/pages/big.tsx:1 handler: serialization has no place in a read and is gone"],
  },
  {
    name: "the load of a layout",
    files: {
      "app/layouts/shop.load.ts": `import { getUser } from "#server"

export const load = async () => {
  const { name } = await getUser()
  return { name, year: 2026 }
}
`,
      "app/layouts/shop.tsx": `import { useData } from "@hamur/adapter-react"
import type { ReactNode } from "react"

export default function Shop({ children }: { children: ReactNode }) {
  const { name } = useData<{ name: string }>()
  return <div title={name}>{children}</div>
}
`,
    },
    after: {
      "server/layouts/shop.ts": `import { defineHandler } from "hamur/server"
import { getUser } from "../user.ts"

export const loadLayoutShop = defineHandler({
  method: "GET",
  handler: async () => {
    const { name } = await getUser()
    return { name, year: 2026 }
  },
})
`,
      "app/layouts/shop.tsx": `import { useData, read } from "@hamur/adapter-react"
import type { ReactNode } from "react"
import { loadLayoutShop } from "#server"

export const reads = { layoutShop: read(loadLayoutShop) }

export default function Shop({ children }: { children: ReactNode }) {
  const { layoutShop: { name } } = useData(reads)
  return <div title={name}>{children}</div>
}
`,
      "server/index.ts": `export { getPost, listPosts } from "./posts.ts"
export { getUser } from "./user.ts"
export { addPost } from "./add-post.ts"
export { loadLayoutShop } from "./layouts/shop.ts"
`,
      "app/layouts/shop.load.ts": null,
    },
    review: [
      "server/layouts/shop.ts:1 logic: its body is a handler now, which runs on the server also after a link and has an address of its own: check what it answers to a caller that is not the page",
    ],
  },
  {
    name: "a request header and the signal",
    files: {
      "app/pages/me.load.ts": `import { unauthorized, type Load } from "hamur/app"
import { getUser } from "#server"

export const load = (async ({ event, signal }) => {
  if (!event?.request.headers.get("authorization")) unauthorized()
  signal.throwIfAborted()
  return { user: await getUser() }
}) satisfies Load
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { user } = useData()
  return <p>{user.name}</p>
}
`,
    },
    after: {
      "server/pages/me.ts": `import { defineHandler } from "hamur/server"
import { unauthorized } from "hamur/app"
import { getUser } from "../user.ts"

export const loadMe = defineHandler({
  method: "GET",
  handler: async (_, { event, signal }) => {
    if (!event?.request.headers.get("authorization")) unauthorized()
    signal.throwIfAborted()
    return { user: await getUser() }
  },
})
`,
      "app/pages/me.tsx": `import { useData, read } from "@hamur/adapter-react"
import { loadMe } from "#server"

export const reads = { me: read(loadMe) }

export default function Page() {
  const { me: { user } } = useData(reads)
  return <p>{user.name}</p>
}
`,
      "server/index.ts": `export { getPost, listPosts } from "./posts.ts"
export { getUser } from "./user.ts"
export { addPost } from "./add-post.ts"
export { loadMe } from "./pages/me.ts"
`,
      "app/pages/me.load.ts": null,
    },
    review: [
      "server/pages/me.ts:1 logic: its body is a handler now, which runs on the server also after a link and has an address of its own: check what it answers to a caller that is not the page",
    ],
  },
]

describe("a load file that moves", () => {
  test.each(WRITTEN)("$name", async ({ files, after, review }) => {
    const result = await planned({ ...SERVER, ...files })
    expect(result.left).toEqual([])
    expect(result.after).toEqual(after)
    expect(result.review).toEqual(review)
  })

  test.each(WRITTEN)("$name: the build reads what is written, and a second run changes nothing", async ({ files }) => {
    const { dir, plan } = await planned({ ...SERVER, ...files })
    await checkPlan(dir, dir, plan)
    await writePlan(dir, plan, "upgrade")
    const pages = plan.changes.filter(({ path, remove }) => !remove && /^app\/(?:pages|layouts)\//.test(path))
    expect(pages.length).toBeGreaterThan(0)
    await scan(
      dir,
      pages.map(({ path }) => path),
    )
    expect(await planReads(dir, PLACES)).toEqual({ changes: [], moved: [], review: [], left: [], types: [] })
  })
})

const LOAD = `import { getUser } from "#server"

export const load = () => getUser()
`
const SPLIT = `const late = (): Promise<string> => new Promise((resolve) => setTimeout(() => resolve("late"), 10))

export const load = () => ({ title: "Lamp", note: late() })
`

const HOOKS: Array<{ library: string; path: string; page: string; one: string; split: string | null }> = [
  {
    library: "preact",
    path: "app/pages/me.tsx",
    page: `import { useData } from "@hamur/adapter-preact"

export default function Me() {
  const { name } = useData<{ name: string }>()
  return <p>{name}</p>
}
`,
    one: `import { useData, read } from "@hamur/adapter-preact"
import { getUser } from "#server"

export const reads = { user: read(getUser) }

export default function Me() {
  const { user: { name } } = useData(reads)
  return <p>{name}</p>
}
`,
    split: `import { useData, read } from "@hamur/adapter-preact"
import { loadMe, loadMeNote } from "#server"

export const reads = { me: read(loadMe), note: read(loadMeNote, undefined, { lazy: true }) }

export default function Me() {
  const { me: { name } } = useData(reads)
  return <p>{name}</p>
}
`,
  },
  {
    library: "html",
    path: "app/pages/me.ts",
    page: `import { useData } from "@hamur/adapter-html"

export default (): string => \`<p>\${useData<{ name: string }>().name}</p>\`
`,
    one: `import { useData, read } from "@hamur/adapter-html"
import { getUser } from "#server"

export const reads = { user: read(getUser) }

export default (): string => \`<p>\${useData(reads).user.name}</p>\`
`,
    split: null,
  },
  {
    library: "vue",
    path: "app/pages/me.vue",
    page: `<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"

const data = useData<{ name: string }>()
</script>

<template>
  <p>{{ data.name }}</p>
</template>
`,
    one: `<script lang="ts">
import { getUser } from "#server"
import { read } from "@hamur/adapter-vue"

export const reads = { user: read(getUser) }
</script>

<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"
import { computed } from "vue"

const loaded = useData(reads)
const data = computed(() => loaded.value.user)
</script>

<template>
  <p>{{ data.name }}</p>
</template>
`,
    split: `<script lang="ts">
import { loadMe, loadMeNote } from "#server"
import { read } from "@hamur/adapter-vue"

export const reads = { me: read(loadMe), note: read(loadMeNote, undefined, { lazy: true }) }
</script>

<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"
import { computed } from "vue"

const loaded = useData(reads)
const data = computed(() => ({ ...loaded.value.me, note: loaded.value.note }))
</script>

<template>
  <p>{{ data.name }}</p>
</template>
`,
  },
  {
    library: "svelte",
    path: "app/pages/me.svelte",
    page: `<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"

  const data = useData<{ name: string }>()
</script>

<p>{data.value.name}</p>
`,
    one: `<script module lang="ts">
  import { getUser } from "#server"
  import { read } from "@hamur/adapter-svelte"

  export const reads = { user: read(getUser) }
</script>

<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"

  const loaded = useData(reads)
  const data = { get value() { return loaded.value.user } }
</script>

<p>{data.value.name}</p>
`,
    split: `<script module lang="ts">
  import { loadMe, loadMeNote } from "#server"
  import { read } from "@hamur/adapter-svelte"

  export const reads = { me: read(loadMe), note: read(loadMeNote, undefined, { lazy: true }) }
</script>

<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"

  const loaded = useData(reads)
  const data = { get value() { return { ...loaded.value.me, note: loaded.value.note } } }
</script>

<p>{data.value.name}</p>
`,
  },
  {
    library: "solid",
    path: "app/pages/me.tsx",
    page: `import { useData } from "@hamur/adapter-solid"

export default function Me() {
  const data = useData() as () => { name: string }
  return <p>{data().name}</p>
}
`,
    one: `import { useData, read } from "@hamur/adapter-solid"
import { getUser } from "#server"

export const reads = { user: read(getUser) }

export default function Me() {
  const loaded = useData(reads)
  const data = () => loaded().user
  return <p>{data().name}</p>
}
`,
    split: `import { useData, read } from "@hamur/adapter-solid"
import { loadMe, loadMeNote } from "#server"

export const reads = { me: read(loadMe), note: read(loadMeNote, undefined, { lazy: true }) }

export default function Me() {
  const loaded = useData(reads)
  const data = () => ({ ...loaded().me, note: loaded().note })
  return <p>{data().name}</p>
}
`,
  },
  {
    library: "qwik",
    path: "app/pages/me.tsx",
    page: `import { component$ } from "@qwik.dev/core"
import { useData } from "@hamur/adapter-qwik"

export default component$(() => {
  const data = useData<{ name: string }>()
  return <p>{data.value.name}</p>
})
`,
    one: `import { component$, useComputed$ } from "@qwik.dev/core"
import { useData, read } from "@hamur/adapter-qwik"
import { getUser } from "#server"

export const reads = { user: read(getUser) }

export default component$(() => {
  const loaded = useData(reads)
  const data = useComputed$(() => loaded.value.user)
  return <p>{data.value.name}</p>
})
`,
    split: null,
  },
  {
    library: "angular",
    path: "app/pages/me.ts",
    page: `import { Component } from "@angular/core"
import { injectData } from "@hamur/adapter-angular"

@Component({ template: "<p>{{ data().name }}</p>" })
export default class Me {
  protected readonly data = injectData<{ name: string }>()
}
`,
    one: `import { Component, computed } from "@angular/core"
import { injectData, read } from "@hamur/adapter-angular"
import { getUser } from "#server"

export const reads = { user: read(getUser) }

@Component({ template: "<p>{{ data().name }}</p>" })
export default class Me {
  private readonly loaded = injectData(reads)
  protected readonly data = computed(() => this.loaded().user)
}
`,
    split: `import { Component, computed } from "@angular/core"
import { injectData, read } from "@hamur/adapter-angular"
import { loadMe, loadMeNote } from "#server"

export const reads = { me: read(loadMe), note: read(loadMeNote, undefined, { lazy: true }) }

@Component({ template: "<p>{{ data().name }}</p>" })
export default class Me {
  private readonly loaded = injectData(reads)
  protected readonly data = computed(() => ({ ...this.loaded().me, note: this.loaded().note }))
}
`,
  },
]

describe("the hook line of each library", () => {
  test.each(HOOKS)("$library", async ({ path, page, one, split }) => {
    const load = path.replace(/\.\w+$/, ".load.ts")
    const whole = await planned({ ...SERVER, [path]: page, [load]: LOAD })
    expect(whole.after).toEqual({ [path]: one, [load]: null })
    const parts = await planned({ [path]: page, [load]: SPLIT })
    expect(parts.after[path] ?? null).toBe(split)
    expect(parts.left).toHaveLength(split === null ? 1 : 0)
  })

  test("a declarator after the hook's cast stays", async () => {
    const page = `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const user = useData() as { user: Array<string> }, count = 2
  return <p>{count}</p>
}
`
    const { after } = await planned({ ...SERVER, "app/pages/me.tsx": page, "app/pages/me.load.ts": LOAD })
    expect(after["app/pages/me.tsx"]).toContain("useData(reads).user as { user: Array<string> }, count = 2\n")
  })
})

const LEFT: Array<{ name: string; files: Files; places?: Partial<AppPlaces>; left: string[] }> = [
  {
    name: "constants of the page",
    files: {
      "app/pages/me.load.ts": `export const load = () => ({ user: { name: "Ada" } })
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { user } = useData()
  return <p>{user.name}</p>
}
`,
    },
    left: ["app/pages/me.load.ts:1 constants: it returns constants or values of the URL; write them in the component"],
  },
  {
    name: "params handed back",
    files: {
      "app/pages/posts/[id].load.ts": `export const load = ({ params }) => ({ id: params.id })
`,
      "app/pages/posts/[id].tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { id } = useData()
  return <p>{id}</p>
}
`,
    },
    left: [
      "app/pages/posts/[id].load.ts:1 constants: it returns constants or values of the URL; write them in the component",
    ],
  },
  {
    name: "the API of a module",
    files: {
      "app/pages/me.load.ts": `import { queryCollection } from "@hamur/content"

export const load = () => queryCollection("docs").all()
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { user } = useData()
  return <p>{user.name}</p>
}
`,
    },
    left: [
      "app/pages/me.load.ts:3 module: it calls the API of a module; write a function in a file of app/ and read that",
    ],
  },
  {
    name: "ctx.fetch",
    files: {
      "app/pages/me.load.ts": `export const load = async ({ fetch }) => ({ user: await (await fetch("/api/me")).json() })
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { user } = useData()
  return <p>{user.name}</p>
}
`,
    },
    left: [
      "app/pages/me.load.ts:1 fetch: it calls ctx.fetch, which sends the visitor's cookie to a route of the app and $fetch does not; read the handler of that route",
    ],
  },
  {
    name: "parent() and the load it reads",
    files: {
      "app/pages/me.load.ts": `import { getUser } from "#server"

export const load = async ({ parent }) => {
  await parent()
  return { user: await getUser() }
}
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { user } = useData()
  return <p>{user.name}</p>
}
`,
      "app/layouts/default.load.ts": `import { getUser } from "#server"

export const load = async () => ({ user: await getUser() })
`,
      "app/layouts/default.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { user } = useData()
  return <p>{user.name}</p>
}
`,
    },
    left: [
      "app/layouts/default.load.ts:1 wrapped: app/pages/me.load.ts takes its data with parent()",
      "app/pages/me.load.ts:3 logic: it awaits parent(); write one handler that calls the handler of the parent's data",
    ],
  },
  {
    name: "what a middleware set",
    files: {
      "app/pages/me.load.ts": `import { getUser } from "#server"

export const load = async ({ context }) => ({ user: context.user ?? (await getUser()) })
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { user } = useData()
  return <p>{user.name}</p>
}
`,
    },
    left: [
      "app/pages/me.load.ts:3 logic: it reads what route middleware set in ctx.context; set it in a middleware of the handler",
    ],
  },
  {
    name: "depends()",
    files: {
      "app/pages/me.load.ts": `import { getUser } from "#server"

export const load = async ({ depends }) => {
  depends("me")
  return { user: await getUser() }
}
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { user } = useData()
  return <p>{user.name}</p>
}
`,
    },
    left: [
      "app/pages/me.load.ts:3 logic: it declares keys with depends(), which router.refresh(key) reads; refresh the handler instead",
    ],
  },
  {
    name: "prime()",
    files: {
      "app/pages/me.load.ts": `import { getUser } from "#server"

export const load = async ({ prime }) => {
  prime("me", await getUser())
  return { user: await getUser() }
}
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { user } = useData()
  return <p>{user.name}</p>
}
`,
    },
    left: [
      "app/pages/me.load.ts:3 logic: it fills useAsyncData with prime(); read the handler in the page and drop the useAsyncData",
    ],
  },
  {
    name: "the context as a whole",
    files: {
      "app/pages/me.load.ts": `import { userOf } from "../user.ts"

export const load = (ctx) => userOf(ctx)
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { user } = useData()
  return <p>{user.name}</p>
}
`,
      "app/user.ts": `export const userOf = (ctx) => ({ user: ctx.params })
`,
    },
    left: ["app/pages/me.load.ts:3 app: it hands ctx on as a whole; pass what is needed as the input of a handler"],
  },
  {
    name: "the whole query",
    files: {
      "app/pages/me.load.ts": `import { getPost } from "#server"

export const load = async ({ query }) => ({ user: await getPost(query) })
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { user } = useData()
  return <p>{user.name}</p>
}
`,
    },
    left: [
      'app/pages/me.load.ts:3 wrapped: it passes the whole query on, and a read names each query key; write searchParam("…") for those the handler reads',
    ],
  },
  {
    name: "a handler that is no GET",
    files: {
      "app/pages/me.load.ts": `import { addPost } from "#server"

export const load = async () => ({ user: await addPost() })
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { user } = useData()
  return <p>{user.name}</p>
}
`,
    },
    left: [
      "app/pages/me.load.ts:1 wrapped: addPost is a POST handler, and a page reads GET handlers only; its method is part of its address, so change it by hand",
    ],
  },
  {
    name: "a head",
    files: {
      "app/pages/me.load.ts": `import { getUser } from "#server"

export const head = () => ({ title: "Me" })
export const load = async () => ({ user: await getUser() })
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { user } = useData()
  return <p>{user.name}</p>
}
`,
    },
    left: ["app/pages/me.load.ts:3 wrapped: it has a head; write useHead in the page with the data of the read"],
  },
  {
    name: "headers",
    files: {
      "app/pages/me.load.ts": `import { getUser } from "#server"

export const headers = { "x-frame-options": "DENY" }
export const load = async () => ({ user: await getUser() })
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { user } = useData()
  return <p>{user.name}</p>
}
`,
    },
    left: ["app/pages/me.load.ts:3 wrapped: it has headers; call useResponseHeader in the page"],
  },
  {
    name: "blocking",
    files: {
      "app/pages/me.load.ts": `import { getUser } from "#server"

export const blocking = false
export const load = async () => ({ user: await getUser() })
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { user } = useData()
  return <p>{user.name}</p>
}
`,
    },
    left: [
      "app/pages/me.load.ts:3 wrapped: blocking = false lets the page show before its data; write the read with { lazy: true } and its fallback",
    ],
  },
  {
    name: "an event used for more than a request header",
    files: {
      "app/pages/me.load.ts": `import { getUser } from "#server"

export const load = async ({ event }) => {
  event?.response.headers.set("x-user", "1")
  return { user: await getUser() }
}
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { user } = useData()
  return <p>{user.name}</p>
}
`,
    },
    left: [
      "app/pages/me.load.ts:4 logic: it uses the request for more than reading a header; write the handler by hand",
    ],
  },
  {
    name: "a search schema",
    files: {
      "app/pages/me.load.ts": `import { getPost } from "#server"

export const load = async ({ query }) => ({ user: await getPost({ id: query.id }) })
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { user } = useData()
  return <p>{user.name}</p>
}
`,
      "app/search.ts": `import { std } from "hamur/app"

export default std.object({ id: std.string() })
`,
    },
    left: [
      "app/pages/me.load.ts:3 wrapped: a search schema converts the query of the page; type the input of its handler by hand",
    ],
  },
  {
    name: "the params of a layout",
    files: {
      "app/layouts/shop.load.ts": `import { getPost } from "#server"

export const load = async ({ params }) => ({ user: await getPost({ id: params.id }) })
`,
      "app/layouts/shop.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { user } = useData()
  return <p>{user.name}</p>
}
`,
    },
    left: ["app/layouts/shop.load.ts:3 wrapped: a layout has the params of every page below it; read them in the page"],
  },
  {
    name: "useRouteData elsewhere",
    files: {
      "app/pages/me.load.ts": `import { getUser } from "#server"

export const load = async () => ({ user: await getUser() })
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { user } = useData()
  return <p>{user.name}</p>
}
`,
      "app/components/Name.tsx": `import { useRouteData } from "@hamur/adapter-react"

export const Name = () => <p>{useRouteData("me").user.name}</p>
`,
    },
    left: ["app/pages/me.load.ts:1 wrapped: app/components/Name.tsx reads its data with useRouteData"],
  },
  {
    name: "useMatches with data",
    files: {
      "app/pages/me.load.ts": `import { getUser } from "#server"

export const load = async () => ({ user: await getUser() })
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { user } = useData()
  return <p>{user.name}</p>
}
`,
      "app/app.tsx": `import { Outlet, useMatches } from "@hamur/adapter-react"

export default function App() {
  return <div title={useMatches().map((match) => match.data).join()}><Outlet /></div>
}
`,
    },
    left: ["app/pages/me.load.ts:1 wrapped: app/app.tsx reads its data with useMatches"],
  },
  {
    name: "a component that reads the data of the page",
    files: {
      "app/pages/me.load.ts": `import { getUser } from "#server"

export const load = async () => ({ user: await getUser() })
`,
      "app/pages/me.tsx": `import { Name } from "../components/Name.tsx"

export default function Me() {
  return <Name />
}
`,
      "app/components/Name.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { user } = useData()
  return <p>{user.name}</p>
}
`,
    },
    left: [
      "app/pages/me.load.ts:1 wrapped: app/components/Name.tsx reads its data too; hand it on as a prop, or write its reads by hand",
    ],
  },
  {
    name: "an importer of the code of the load",
    files: {
      "app/pages/me.load.ts": `import { getUser } from "#server"

export const load = async () => ({ user: await getUser() })
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { user } = useData()
  return <p>{user.name}</p>
}
`,
      "app/lib.ts": `import { load } from "./pages/me.load.ts"

export const again = load
`,
    },
    left: ["app/pages/me.load.ts:1 wrapped: app/lib.ts imports it"],
  },
  {
    name: "the page has a read of its own",
    files: {
      "app/pages/me.load.ts": `import { getUser } from "#server"

export const load = async () => ({ user: await getUser() })
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

const read = (user) => user.name

export default function Page() {
  const { user } = useData()
  return <p>{read(user)}</p>
}
`,
    },
    left: ["app/pages/me.load.ts:1 wrapped: the page has a read of its own; rename it"],
  },
  {
    name: "the handler's file is there already",
    files: {
      "app/pages/me.load.ts": `import { getUser } from "#server"

export const load = async () => {
  const { name } = await getUser()
  return { user: { name } }
}
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { user } = useData()
  return <p>{user.name}</p>
}
`,
      "server/pages/me.ts": `export const other = 1
`,
    },
    left: ["app/pages/me.load.ts:1 logic: server/pages/me.ts is there already"],
  },
  {
    name: "a promise in a load that returns in two places",
    files: {
      "app/pages/me.load.ts": `import { getUser, listPosts } from "#server"

export const load = async ({ query }) => {
  if (query.short) return { user: await getUser() }
  return { user: await getUser(), posts: listPosts() }
}
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { user } = useData()
  return <p>{user.name}</p>
}
`,
    },
    left: [
      "app/pages/me.load.ts:5 logic: it leaves a promise unawaited outside the one object it returns; write a handler for each",
    ],
  },
  {
    name: "code of the app that differs by side",
    files: {
      "app/pages/me.load.ts": `import { userOf } from "../user.ts"

export const load = async () => ({ user: await userOf() })
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { user } = useData()
  return <p>{user.name}</p>
}
`,
      "app/user.ts": `export const userOf = async () => ({ name: import.meta.server ? "server" : "browser" })
`,
    },
    left: [
      "app/pages/me.load.ts:1 app: it reaches app/user.ts, which does one thing on the server and another in the browser",
    ],
  },
  {
    name: "an app without a server",
    files: {
      "app/pages/me.load.ts": `import { userOf } from "../user.ts"

export const load = async () => ({ user: await userOf() })
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { user } = useData()
  return <p>{user.name}</p>
}
`,
      "app/user.ts": `export const userOf = async () => ({ name: "Ada" })
`,
    },
    places: { static: true },
    left: [
      "app/pages/me.load.ts:3 app: the app has no server to answer a handler; write what the load does in the component",
    ],
  },
  {
    name: "no page beside it",
    files: {
      "app/pages/me.load.ts": `import { getUser } from "#server"

export const load = async () => ({ user: await getUser() })
`,
    },
    left: ["app/pages/me.load.ts:1 wrapped: no page or layout stands beside it"],
  },
  {
    name: "a Markdown page",
    files: {
      "app/pages/me.load.ts": `import { getUser } from "#server"

export const load = async () => ({ user: await getUser() })
`,
      "app/pages/me.md": `# Me
`,
    },
    left: [
      "app/pages/me.load.ts:1 wrapped: a Markdown page has no reads; call useAsyncData in a component the page shows",
    ],
  },
  {
    name: "a load of an app without scripts",
    files: {
      "app/pages/me.load.ts": `export async function load() {
  const answer = await fetch("https://api.test/", { headers: { key: process.env.API_KEY! } })
  return { stock: await answer.json() }
}
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
    },
    places: { scripts: false },
    left: [
      "app/pages/me.load.ts:1 local: its load ran on the server alone, and a handler of its body would have an address anyone can call; write it by hand",
    ],
  },
  {
    name: "a load of a page without scripts",
    files: {
      "app/pages/me.load.ts": `export async function load() {
  const answer = await fetch("https://api.test/", { headers: { key: process.env.API_KEY! } })
  return { stock: await answer.json() }
}
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}

export const meta = { scripts: false }
`,
    },
    left: [
      "app/pages/me.load.ts:1 local: its load ran on the server alone, and a handler of its body would have an address anyone can call; write it by hand",
    ],
  },
  {
    name: "a load of a page a route rule takes the scripts from",
    files: {
      "app/pages/me.load.ts": `export async function load() {
  const answer = await fetch("https://api.test/", { headers: { key: process.env.API_KEY! } })
  return { stock: await answer.json() }
}
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
    },
    places: { rules: { "/me": { scripts: false } } },
    left: [
      "app/pages/me.load.ts:1 local: its load ran on the server alone, and a handler of its body would have an address anyone can call; write it by hand",
    ],
  },
  {
    name: "a load of a page whose folder takes the scripts from it",
    files: {
      "app/pages/me.load.ts": `export async function load() {
  const answer = await fetch("https://api.test/", { headers: { key: process.env.API_KEY! } })
  return { stock: await answer.json() }
}
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
      "app/pages/_meta.ts": `export const meta = { scripts: false }
`,
    },
    left: [
      "app/pages/me.load.ts:1 local: its load ran on the server alone, and a handler of its body would have an address anyone can call; write it by hand",
    ],
  },
  {
    name: "a load of a page of islands",
    files: {
      "app/pages/me.load.ts": `export async function load() {
  const answer = await fetch("https://api.test/", { headers: { key: process.env.API_KEY! } })
  return { stock: await answer.json() }
}
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
    },
    places: { hydrate: "islands" },
    left: [
      "app/pages/me.load.ts:1 local: its load ran on the server alone, and a handler of its body would have an address anyone can call; write it by hand",
    ],
  },
  {
    name: "a load of a server-only page",
    files: {
      "app/pages/me.load.ts": `export async function load() {
  const answer = await fetch("https://api.test/", { headers: { key: process.env.API_KEY! } })
  return { stock: await answer.json() }
}
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}

export const meta = { serverOnly: true }
`,
    },
    left: [
      "app/pages/me.load.ts:1 local: its load ran on the server alone, and a handler of its body would have an address anyone can call; write it by hand",
    ],
  },
  {
    name: "a load of a layout around pages without scripts",
    files: {
      "app/layouts/default.load.ts": `import { getUser } from "#server"

export const load = () => getUser()
`,
      "app/layouts/default.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
      "app/pages/me.tsx": `export const meta = { scripts: false }
export default () => null
`,
    },
    left: [
      "app/layouts/default.load.ts:1 handler: no page around it hands its load to the browser, and a read of a layout does; write it by hand",
    ],
  },
  {
    name: "a body in an app whose config was not read",
    files: {
      "app/pages/me.load.ts": `export async function load() {
  const answer = await fetch("https://api.test/", { headers: { key: process.env.API_KEY! } })
  return { stock: await answer.json() }
}
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
    },
    places: { unread: true },
    left: [
      "app/pages/me.load.ts:1 local: the config was not read, so what stands before a handler of it is not known; write it by hand",
    ],
  },
  {
    name: "an unawaited get of a client",
    files: {
      "app/pages/me.load.ts": `import { api } from "../lib/api.ts"

export const load = () => ({ name: "Ada", posts: api.get("/posts") })
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
      "app/lib/api.ts": `const get = async (path: string) => (await fetch(path)).json()
export const api = { get, list: () => get("/x") }
`,
    },
    left: [
      "app/pages/me.load.ts:3 app: the code does not say whether api.get() gives a promise; await it, or type what it returns",
    ],
  },
  {
    name: "an unawaited call of a client the load made",
    files: {
      "app/pages/me.load.ts": `import { createApi } from "../lib/api.ts"

export const load = async () => {
  const api = createApi()
  await api.ready()
  return { name: "Ada", posts: api.list() }
}
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
      "app/lib/api.ts": `const get = async (path: string) => (await fetch(path)).json()
export const api = { get, list: () => get("/x") }
`,
    },
    left: [
      "app/pages/me.load.ts:6 app: the code does not say whether api.list() gives a promise; await it, or type what it returns",
    ],
  },
  {
    name: "an unawaited call two members deep",
    files: {
      "app/pages/me.load.ts": `import { db } from "../lib/api.ts"

export const load = () => ({ name: "Ada", posts: db.posts.find() })
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
      "app/lib/api.ts": `const get = async (path: string) => (await fetch(path)).json()
export const api = { get, list: () => get("/x") }
`,
    },
    left: [
      "app/pages/me.load.ts:3 app: the code does not say whether db.posts.find() gives a promise; await it, or type what it returns",
    ],
  },
  {
    name: "a function that hands on the promise of a client",
    files: {
      "app/pages/me.load.ts": `import { api } from "../lib/api.ts"

const posts = () => api.get("/x")

export const load = () => ({ name: "Ada", posts: posts() })
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
      "app/lib/api.ts": `const get = async (path: string) => (await fetch(path)).json()
export const api = { get, list: () => get("/x") }
`,
    },
    left: [
      "app/pages/me.load.ts:5 app: the code does not say whether posts() gives a promise; await it, or type what it returns",
    ],
  },
  {
    name: "a constant that holds a promise",
    files: {
      "app/pages/me.load.ts": `import { api } from "../lib/api.ts"

const posts = api.get("/x")

export const load = () => ({ name: "Ada", posts })
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
      "app/lib/api.ts": `const get = async (path: string) => (await fetch(path)).json()
export const api = { get, list: () => get("/x") }
`,
    },
    left: [
      "app/pages/me.load.ts:5 app: the code does not say whether posts gives a promise; await it, or type what it returns",
    ],
  },
  {
    name: "an unawaited get of an awaited store",
    files: {
      "app/pages/me.load.ts": `import { connect } from "../lib/api.ts"

export const load = async () => {
  const store = await connect()
  return { name: "Ada", posts: store.get("/x") }
}
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
      "app/lib/api.ts": `const get = async (path: string) => (await fetch(path)).json()
export const api = { get, list: () => get("/x") }
`,
    },
    left: [
      "app/pages/me.load.ts:5 app: the code does not say whether store.get() gives a promise; await it, or type what it returns",
    ],
  },
  {
    name: "a .js specifier that names the load file",
    files: {
      "app/pages/me.load.ts": `import { getUser } from "#server"

export const load = () => getUser()
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
      "app/lib/x.ts": `import { load } from "../pages/me.load.js"
export const again = load
`,
    },
    left: ["app/pages/me.load.ts:1 handler: app/lib/x.ts imports it"],
  },
  {
    name: "a test outside the folders read that imports it",
    files: {
      "app/pages/me.load.ts": `import { getUser } from "#server"

export const load = () => getUser()
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
      "test/x.test.ts": `import { load } from "../app/pages/me.load.ts"
load()
`,
    },
    left: ["app/pages/me.load.ts:1 handler: test/x.test.ts imports it"],
  },
  ...["test/x.test.ts", "app/lib/x.ts"].map((importer) => ({
    name: `an import of it by an alias of package.json in ${importer}`,
    files: {
      "package.json": JSON.stringify({ imports: { "#me": "./app/pages/me.load.ts" } }),
      "app/pages/me.load.ts": `import { getUser } from "#server"

export const load = () => getUser()
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
      [importer]: `import { load } from "#me"
load()
`,
    },
    left: [`app/pages/me.load.ts:1 handler: ${importer} imports it`],
  })),
  {
    name: "a name an export * of the door has",
    files: {
      "app/pages/me.load.ts": `export async function load() {
  const answer = await fetch("https://api.test/", { headers: { key: process.env.API_KEY! } })
  return { stock: await answer.json() }
}
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
      "server/index.ts": `export { getPost, listPosts } from "./posts.ts"
export { getUser } from "./user.ts"
export * from "./extra.ts"
`,
      "server/extra.ts": `import { defineHandler } from "hamur/server"

export const loadMe = defineHandler({ method: "GET", handler: () => 1 })
`,
    },
    left: ["app/pages/me.load.ts:1 local: the door has a loadMe already"],
  },
  {
    name: "a hook imported from a file of the app",
    files: {
      "app/pages/me.load.ts": `import { getUser } from "#server"

export const load = () => getUser()
`,
      "app/pages/me.tsx": `import { useData } from "../lib/hooks.ts"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
      "app/lib/hooks.ts": `export { useData } from "@hamur/adapter-react"
`,
    },
    left: [
      "app/pages/me.load.ts:1 handler: app/pages/me.tsx names useData in a form this fix does not rewrite; call the hook of the adapter by its name",
    ],
  },
  {
    name: "a hook under another name",
    files: {
      "app/pages/me.load.ts": `import { getUser } from "#server"

export const load = () => getUser()
`,
      "app/pages/me.tsx": `import { useMine } from "../lib/hooks.ts"

export default () => <p>{useMine().name}</p>
`,
      "app/lib/hooks.ts": `export { useData as useMine } from "@hamur/adapter-react"
`,
    },
    left: [
      "app/pages/me.load.ts:1 handler: app/lib/hooks.ts names useData in a form this fix does not rewrite; call the hook of the adapter by its name",
    ],
  },
  {
    name: "a hook of a namespace import",
    files: {
      "app/pages/me.load.ts": `import { getUser } from "#server"

export const load = () => getUser()
`,
      "app/pages/me.tsx": `import * as hamur from "@hamur/adapter-react"

export default () => <p>{hamur.useData().name}</p>
`,
    },
    left: [
      "app/pages/me.load.ts:1 handler: app/pages/me.tsx names useData in a form this fix does not rewrite; call the hook of the adapter by its name",
    ],
  },
  {
    name: "an import for its side effects",
    files: {
      "app/pages/me.load.ts": `import "../setup.ts"
import { getUser } from "#server"

export const load = () => getUser()
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
      "app/setup.ts": `globalThis.a = 1
`,
    },
    left: ["app/pages/me.load.ts:1 handler: it imports ../setup.ts for its side effects"],
  },
  {
    name: "a call above the load",
    files: {
      "app/pages/me.load.ts": `import { getUser } from "#server"
import { track } from "../track.ts"

track("me")

export const load = () => getUser()
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
      "app/track.ts": `export const track = (name: string) => {}
`,
    },
    left: ["app/pages/me.load.ts:4 handler: it runs code when it is imported"],
  },
  {
    name: "an if above the load",
    files: {
      "app/pages/me.load.ts": `import { cache } from "../track.ts"

const other = true
if (other) cache.clear()

export async function load() {
  await cache.ready()
  return { name: "Ada" }
}
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
      "app/track.ts": `export const cache = new Map()
`,
    },
    left: ["app/pages/me.load.ts:4 app: it runs code when it is imported"],
  },
  {
    name: "an unused constant that calls something",
    files: {
      "app/pages/me.load.ts": `import { getUser } from "#server"
import { start } from "../track.ts"

const started = start()

export const load = () => getUser()
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
      "app/track.ts": `export const start = () => 1
`,
    },
    left: ["app/pages/me.load.ts:4 handler: its started runs code when it is imported and nothing uses it; remove it"],
  },
  {
    name: "a path with no Latin letter",
    files: {
      "app/pages/новости.load.ts": `export async function load() {
  const answer = await fetch("https://api.test/", { headers: { key: process.env.API_KEY! } })
  return { stock: await answer.json() }
}
`,
      "app/pages/новости.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
    },
    left: [
      "app/pages/новости.load.ts:1 local: the path of the page has no Latin letter or digit to name its handler by; write it by hand",
    ],
  },
  {
    name: "a query key read as a list",
    files: {
      "app/pages/me.load.ts": `export async function load({ query }) {
  await new Promise((resolve) => setTimeout(resolve, 1))
  return { name: Array.isArray(query.tag) ? query.tag : [query.tag] }
}
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
    },
    left: [
      "app/pages/me.load.ts:1 local: it takes a repeated query key as a list, which no std input holds beside a string; type the input of its handler by hand",
    ],
  },
  {
    name: "typeof window",
    files: {
      "app/pages/me.load.ts": `export async function load() {
  await 0
  return { name: typeof window === "undefined" ? "server" : "browser" }
}
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
    },
    left: ["app/pages/me.load.ts:1 local: it uses an API of the browser"],
  },
  {
    name: "a storage of globalThis",
    files: {
      "app/pages/me.load.ts": `export async function load() {
  await 0
  return { name: globalThis.localStorage?.getItem("a") }
}
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
    },
    left: ["app/pages/me.load.ts:1 local: it uses an API of the browser"],
  },
  {
    name: "a function that asks for its side",
    files: {
      "app/pages/me.load.ts": `import { side } from "../lib/side.ts"

export async function load() {
  await 0
  return { name: side() }
}
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
      "app/lib/side.ts": `export const side = () => (typeof window === "undefined" ? "a" : "b")
`,
    },
    left: [
      "app/pages/me.load.ts:1 app: it reaches app/lib/side.ts, which does one thing on the server and another in the browser",
    ],
  },
  {
    name: "a page with a redirect of its own",
    files: {
      "app/pages/old.load.ts": `import { redirect } from "hamur/app"

export const load = () => {
  throw redirect("/new", 301)
}
`,
      "app/pages/old.tsx": `export const meta = { redirect: "/other" }

export default () => null
`,
    },
    left: ["app/pages/old.load.ts:1 throws: the page has a meta.redirect already"],
  },
]

describe("a load file that stays", () => {
  test.each(LEFT)("$name", async ({ files, places, left }) => {
    const result = await planned({ ...SERVER, ...files }, places)
    expect(result.left).toEqual(left)
    expect(result.plan.changes).toEqual([])
    expect(result.plan.moved).toEqual([])
  })
})

const LINES: { name: string; files: Files; places?: Partial<AppPlaces>; review: string[] }[] = [
  {
    name: "a read of an app without scripts",
    files: {
      "app/pages/me.load.ts": `import { getUser } from "#server"

export const load = () => getUser()
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
    },
    places: { scripts: false },
    review: [],
  },
  {
    name: "the route middleware of the page, of its folder and of a module",
    files: {
      "app/pages/me.load.ts": `export async function load() {
  const answer = await fetch("https://api.test/", { headers: { key: process.env.API_KEY! } })
  return { stock: await answer.json() }
}
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}

export const meta = { middleware: auth }
`,
      "app/pages/_meta.ts": `import { auth } from "../auth.ts"

export const meta = { middleware: auth }
`,
      "app/auth.ts": `export const auth = () => {}
`,
      "modules/auth.ts": `import { addRouteMiddleware } from "hamur/kit"
export default () => addRouteMiddleware({ path: "../app/auth.ts", global: true })
`,
      "modules/free.ts": `import { addRouteMiddleware } from "hamur/kit"
export default () => addRouteMiddleware({ path: "./f.ts", global: true })
`,
      "modules/f.ts": `export default defineRouteMiddleware(() => {}, { readsWait: false })
`,
    },
    places: { roots: ["app", "server", "modules"] },
    review: [
      "server/pages/me.ts:1 local: its body is a handler now, which runs on the server also after a link and has an address of its own: check what it answers to a caller that is not the page; the route middleware of app/pages/_meta.ts, app/pages/me.tsx, modules/auth.ts does not run for that address",
    ],
  },
  {
    name: "the route middleware of a module outside the folders read",
    files: {
      "app/pages/me.load.ts": `export async function load() {
  const answer = await fetch("https://api.test/", { headers: { key: process.env.API_KEY! } })
  return { stock: await answer.json() }
}
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
      "auth-module.ts": `import { addRouteMiddleware } from "hamur/kit"

export default () => addRouteMiddleware({ path: "./auth.ts", global: true })
`,
    },
    review: [
      "server/pages/me.ts:1 local: its body is a handler now, which runs on the server also after a link and has an address of its own: check what it answers to a caller that is not the page; the route middleware of auth-module.ts does not run for that address",
    ],
  },
  {
    name: "an access rule of the config",
    files: {
      "app/pages/me.load.ts": `export async function load() {
  const answer = await fetch("https://api.test/", { headers: { key: process.env.API_KEY! } })
  return { stock: await answer.json() }
}
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
    },
    places: { rules: { "/me": { basicAuth: { username: "a", password: "b" } } } },
    review: [
      "server/pages/me.ts:1 local: its body is a handler now, which runs on the server also after a link and has an address of its own: check what it answers to a caller that is not the page; the rule basicAuth of /me does not hold for that address",
    ],
  },
  {
    name: "an access rule of the page",
    files: {
      "app/pages/me.load.ts": `export async function load() {
  const answer = await fetch("https://api.test/", { headers: { key: process.env.API_KEY! } })
  return { stock: await answer.json() }
}
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}

export const meta = { rules: { basicAuth: { username: "a", password: "b" } } }
`,
    },
    review: [
      "server/pages/me.ts:1 local: its body is a handler now, which runs on the server also after a link and has an address of its own: check what it answers to a caller that is not the page; the rule basicAuth does not hold for that address",
    ],
  },
  {
    name: "methods of awaited data",
    files: {
      "app/pages/me.load.ts": `import { api } from "../lib/api.ts"

export const load = async () => {
  const rows = await api.get("/x")
  return { name: "Ada", posts: rows.filter((row) => row.id.trim()).map(({ id }) => id.toUpperCase()), n: Math.max(1, rows.length) }
}
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
      "app/lib/api.ts": `const get = async (path: string) => (await fetch(path)).json()
export const api = { get, list: () => get("/x") }
`,
    },
    review: [
      "server/pages/me.ts:1 app: its body is a handler now, which runs on the server also after a link and has an address of its own: check what it answers to a caller that is not the page",
    ],
  },
  {
    name: "methods of a constant of the app",
    files: {
      "app/pages/me.load.ts": `import { ALL } from "../lib/all.ts"

export const load = () => ({ name: "Ada", all: ALL.map(({ id }) => id).join() })
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
      "app/lib/all.ts": `export const ALL: Array<{ id: string }> = [{ id: "a" }]
`,
    },
    review: [
      "server/pages/me.ts:1 app: its body is a handler now, which runs on the server also after a link and has an address of its own: check what it answers to a caller that is not the page",
    ],
  },
  {
    name: "a find with a function",
    files: {
      "app/pages/me.load.ts": `import { api } from "../lib/api.ts"

export const load = async () => {
  const rows = await api.list()
  return { name: "Ada", post: rows.find((row) => row.id === "1") }
}
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
      "app/lib/api.ts": `const get = async (path: string) => (await fetch(path)).json()
export const api = { get, list: () => get("/x") }
`,
    },
    review: [
      "server/pages/me.ts:1 app: its body is a handler now, which runs on the server also after a link and has an address of its own: check what it answers to a caller that is not the page",
    ],
  },
  {
    name: "code nothing used",
    files: {
      "app/pages/me.load.ts": `import { getUser } from "#server"

const LIMIT = 10
interface Old { a: string }

export const load = () => getUser()
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
    },
    review: [
      "app/pages/me.tsx:1 handler: its LIMIT, which nothing used, is gone; its Old, which nothing used, is gone",
    ],
  },
  {
    name: "a read on a path with no Latin letter",
    files: {
      "app/pages/новости.load.ts": `import { getUser } from "#server"

export const load = () => getUser()
`,
      "app/pages/новости.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
    },
    review: [],
  },
  {
    name: "a query key",
    files: {
      "app/pages/me.load.ts": `export async function load({ query }) {
  await new Promise((resolve) => setTimeout(resolve, 1))
  return { name: query.name ?? "x" }
}
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
    },
    review: [
      "server/pages/me.ts:1 local: its body is a handler now, which runs on the server also after a link and has an address of its own: check what it answers to a caller that is not the page; a repeated query key (name) was a list and is a 400 now",
    ],
  },
  {
    name: "a header the handler of a read sets",
    files: {
      "app/pages/me.load.ts": `import { getUser } from "#server"

export const load = () => getUser()
`,
      "app/pages/me.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const data = useData()
  return <p>{data.name}</p>
}
`,
      "server/user.ts": `import { defineHandler } from "hamur/server"

export const getUser = defineHandler({
  method: "GET",
  handler: (_, { event }) => {
    event.response.headers.set("Cache-Control", "max-age=60")
    return { name: "Ada" }
  },
})
`,
    },
    review: [
      "app/pages/me.tsx:1 handler: server/user.ts sets cache-control, which the load gave to the document and a read does not",
    ],
  },
]

describe("what the lines of a written file name", () => {
  test.each(LINES)("$name", async ({ files, places, review }) => {
    const result = await planned({ ...SERVER, ...files }, places)
    expect(result.left).toEqual([])
    expect(result.plan.moved).toHaveLength(1)
    expect(result.review).toEqual(review)
  })
})

const USER_LOAD = `import { getUser } from "#server"

export const load = () => getUser()
`

const CARD = `import { useData } from "@hamur/adapter-react"

export const Card = () => <p>{useData().name}</p>
`

const PACKAGE = JSON.stringify({ imports: { "#app/*": "./app/*" }, dependencies: { "@acme/api": "1.0.0" } })

const mePage = (card?: string) => `import { useData } from "@hamur/adapter-react"
${card ? `import { Card } from "${card}"\n` : ""}
export default function Page() {
  const data = useData()
  return <p>{data.name}${card ? "<Card />" : ""}</p>
}
`

const app = (load: string, more: Files = {}): Files => ({
  ...SERVER,
  "package.json": PACKAGE,
  "app/pages/me.load.ts": load,
  "app/pages/me.tsx": mePage(),
  ...more,
})

const CARD_READS = "app/components/card.tsx reads its data too; hand it on as a prop, or write its reads by hand"

describe("a file this fix finds, or cannot find, by its import", () => {
  const cases: Array<{ name: string; files: Files; reason: string }> = [
    {
      name: "a component behind an import of package.json",
      files: { "app/pages/me.tsx": mePage("#app/components/card.tsx"), "app/components/card.tsx": CARD },
      reason: CARD_READS,
    },
    {
      name: "a component behind a path of an extended tsconfig",
      files: {
        "app/pages/me.tsx": mePage("$ui/card"),
        "app/components/card.tsx": CARD,
        "tsconfig.json": '{ "extends": "./tsconfig.base.json" }',
        "tsconfig.base.json": '{ "compilerOptions": { "paths": { "$ui/*": ["./app/components/*"] } } }',
      },
      reason: CARD_READS,
    },
    {
      name: "a load file imported through package.json",
      files: { "app/lib/again.ts": 'export { load } from "#app/pages/me.load.ts"\n' },
      reason: "app/lib/again.ts imports it",
    },
    {
      name: "an importer whose alias nothing resolves",
      files: { "test/me.test.ts": 'import { load } from "$pages/me.load"\n' },
      reason: "test/me.test.ts may import it as $pages/me.load",
    },
    {
      name: "a glob that takes the load file",
      files: { "app/lib/all.ts": 'export const all = import.meta.glob("../pages/*.ts")\n' },
      reason: "app/lib/all.ts may import it as ../pages/*.ts",
    },
    {
      name: "a page import nothing resolves",
      files: { "app/pages/me.tsx": mePage("$ui/card") },
      reason: "app/pages/me.tsx imports $ui/card, which this fix cannot find",
    },
    {
      name: "a page import of a file that is not there",
      files: { "app/pages/me.tsx": mePage("../heavy.tsx") },
      reason:
        "app/pages/me.tsx imports ../heavy.tsx, which is not there; if a build or a script writes it, run that first",
    },
    {
      name: "a component the page finds with a glob",
      files: {
        "app/pages/me.tsx": `${mePage()}\nexport const cards = import.meta.glob("../components/*.tsx")\n`,
        "app/components/card.tsx": CARD,
      },
      reason: CARD_READS,
    },
    {
      name: "a glob whose pattern is no literal",
      files: { "app/pages/me.tsx": `${mePage()}\nexport const cards = (from: string) => import.meta.glob(from)\n` },
      reason: "app/pages/me.tsx imports a file by a name this fix cannot read",
    },
    {
      name: "an exhaustive glob",
      files: {
        "app/pages/me.tsx": `${mePage()}\nexport const cards = import.meta.glob("../components/*.tsx", { exhaustive: true })\n`,
      },
      reason: "app/pages/me.tsx imports a file by a name this fix cannot read",
    },
    {
      name: "another handler under the name of the one the page reads",
      files: { "app/pages/me.tsx": `import { listPosts as getUser } from "#server"\n${mePage()}` },
      reason: "the page imports listPosts of #server as getUser; rename it",
    },
    {
      name: "a component outside the folders of the app",
      files: { "app/pages/me.tsx": mePage("../../components/Card.tsx"), "components/Card.tsx": CARD },
      reason: "components/Card.tsx reads its data too; hand it on as a prop, or write its reads by hand",
    },
    {
      name: "a component of a layer",
      files: {
        "app/pages/me.tsx": mePage("../../layers/ui/app/components/Card.tsx"),
        "layers/ui/app/components/Card.tsx": CARD,
      },
      reason: "layers/ui/app/components/Card.tsx reads its data too; hand it on as a prop, or write its reads by hand",
    },
    {
      name: "a component imported by a computed name",
      files: {
        "app/pages/me.tsx": `${mePage()}\nexport const show = (name: string) => import(\`../parts/\${name}.tsx\`)\n`,
      },
      reason: "app/pages/me.tsx imports a file by a name this fix cannot read",
    },
    {
      name: "useMatches under another name",
      files: { "app/lib/matches.ts": 'export { useMatches as useLevels } from "@hamur/adapter-react"\n' },
      reason: "app/lib/matches.ts names useRouteData or useMatches in a form this fix does not read",
    },
  ]
  test.each(cases)("$name leaves the load file", async ({ files, reason }) => {
    const { left, plan } = await planned(app(USER_LOAD, files))
    expect(left).toEqual([`app/pages/me.load.ts:1 handler: ${reason}`])
    expect(plan.changes).toEqual([])
  })

  test("a component outside the folders of the app that reads no data does not stop it", async () => {
    const { left, plan } = await planned(
      app(USER_LOAD, {
        "app/pages/me.tsx": mePage("../../components/Card.tsx"),
        "components/Card.tsx": "export const Card = () => <p>card</p>\n",
      }),
    )
    expect(left).toEqual([])
    expect(plan.moved).toHaveLength(1)
  })

  test.each([
    { name: "a pattern that leaves it out", glob: '["../components/*.tsx", "!../components/card.tsx"]' },
    { name: "a query, which takes its text", glob: '"../components/*.tsx", { query: "?raw" }' },
  ])("a component that reads the data does not stop a glob with $name", async ({ glob }) => {
    const { left, plan } = await planned(
      app(USER_LOAD, {
        "app/pages/me.tsx": `${mePage()}\nexport const cards = import.meta.glob(${glob})\n`,
        "app/components/card.tsx": CARD,
      }),
    )
    expect(left).toEqual([])
    expect(plan.moved).toHaveLength(1)
  })

  const POSTS_LOAD = `import { posts } from "../lib/posts.ts"

export const load = async () => ({ name: await posts() })
`
  const POSTS = `const files = import.meta.glob("#app/posts/*.ts")

export const posts = async () => Object.keys(files)
`

  test("a function that finds files with a glob of an import of package.json moves", async () => {
    const { left, plan } = await planned(
      app(POSTS_LOAD, { "app/lib/posts.ts": POSTS, "app/posts/a.ts": 'export const title = "A"\n' }),
    )
    expect(left).toEqual([])
    expect(plan.moved).toHaveLength(1)
  })

  const loads: Array<{ name: string; load: string; files: Files; left: string }> = [
    {
      name: "a branch on its side in a file a glob finds",
      load: POSTS_LOAD,
      files: { "app/lib/posts.ts": POSTS, "app/posts/a.ts": "export const isOpen = typeof window\n" },
      left: "app/pages/me.load.ts:1 app: it reaches app/posts/a.ts, which does one thing on the server and another in the browser",
    },
    {
      name: "a glob of the load from its own folder",
      load: `const files = import.meta.glob("../posts/*.ts")

export const load = async () => ({ name: await files["../posts/a.ts"]() })
`,
      files: { "app/posts/a.ts": 'export const title = "A"\n' },
      left: "app/pages/me.load.ts:1 local: it finds files with import.meta.glob from its own folder; write the pattern with a key of the imports of package.json",
    },
    {
      name: "a branch on its side behind an import of package.json",
      load: `import { side } from "#app/lib/side.ts"

export const load = async () => ({ name: side() })
`,
      files: { "app/lib/side.ts": 'export const side = (): string => (typeof window === "undefined" ? "a" : "b")\n' },
      left: "app/pages/me.load.ts:1 app: it reaches app/lib/side.ts, which does one thing on the server and another in the browser",
    },
    {
      name: "an import of the load nothing resolves",
      load: `import { title } from "$lib/title"

export const load = async () => ({ name: await title() })
`,
      files: {},
      left: "app/pages/me.load.ts:1 app: it imports $lib/title, which this fix cannot find",
    },
    {
      name: "an import nothing resolves in a file it reaches",
      load: `import { title } from "../lib/title.ts"

export const load = async () => ({ name: await title() })
`,
      files: { "app/lib/title.ts": 'import { words } from "$words"\n\nexport const title = async () => words[0]\n' },
      left: "app/pages/me.load.ts:1 app: it reaches app/lib/title.ts, which imports $words, a file this fix cannot find",
    },
  ]
  test.each(loads)("$name", async ({ load, files, left }) => {
    const result = await planned(app(load, files))
    expect(result.left).toEqual([left])
    expect(result.plan.changes).toEqual([])
  })
})

const returning = (value: string, before = "") => `import { api, Api, sql } from "@acme/api"

export const load = async () => {
  await api.ready()
${before}  return { name: "Ada", posts: ${value} }
}
`

describe("a returned value", () => {
  const unsure: Array<{ value: string; before?: string; words?: string }> = [
    { value: 'api.from("posts").select()', words: "api.from()" },
    { value: 'api("/posts").json()', words: "api()" },
    { value: "new Api().all()", words: "new Api()" },
    { value: "sql`select 1`" },
    { value: 'api["all"]()' },
    { value: "api.posts" },
    { value: "[1].map(api)", words: "[1].map()" },
    { value: "posts", before: "  let posts = null\n  posts = api.posts\n" },
    { value: "posts", before: "  const posts = []\n  posts.push(api.first)\n" },
    { value: "posts", before: "  const { posts } = api.all()\n" },
  ]
  test.each(unsure)("$value may be a promise, and the load file stays", async ({ value, before, words }) => {
    const { left, plan } = await planned(app(returning(value, before)))
    expect(left).toHaveLength(1)
    expect(left[0]).toEndWith(
      ` app: the code does not say whether ${words ?? value} gives a promise; await it, or type what it returns`,
    )
    expect(plan.changes).toEqual([])
  })

  const known: Array<{ value: string; before?: string }> = [
    { value: "await sql`select 1`" },
    { value: "await client.all()", before: "  const client = new Api()\n" },
    { value: "rows.map(({ id }) => ({ id }))", before: "  const rows = await api.all()\n" },
    { value: "second", before: "  const [first, second] = await Promise.all([api.all(), api.one()])\n" },
    { value: "ids", before: "  const ids: string[] = []\n  for (const row of await api.all()) ids.push(row.id)\n" },
  ]
  test.each(known)("$value is data, and the load moves", async ({ value, before }) => {
    const { left, plan } = await planned(app(returning(value, before)))
    expect(left).toEqual([])
    expect(plan.moved).toHaveLength(1)
  })
})

test.each([
  { statement: "const limit = 10, page = 2" },
  { statement: "const { limit, page } = { limit: 10, page: 2 }" },
])("$statement leaves the load file that uses it", async ({ statement }) => {
  const { left, plan } = await planned(
    app(`${statement}

export const load = async () => {
  await 0
  return { name: "Ada", posts: limit * page }
}
`),
  )
  expect(left).toEqual([
    "app/pages/me.load.ts:1 local: it declares several names in one statement; give each a statement of its own",
  ])
  expect(plan.changes).toEqual([])
})

describe("the headers a handler sets", () => {
  const cases: Array<{ code: string; review: string[] }> = [
    {
      code: "handleCacheHeaders(event, { maxAge: 60 })",
      review: ["server/user.ts sets cache-control, which the load gave to the document and a read does not"],
    },
    {
      code: 'setHeader(event, "cache-control", "no-store")',
      review: ["server/user.ts sets cache-control, which the load gave to the document and a read does not"],
    },
    {
      code: 'setHeaders(event, { etag: "a", "x-id": "1" })',
      review: ["server/user.ts sets etag, which the load gave to the document and a read does not"],
    },
    { code: 'setHeader(event, "x-id", "1")', review: [] },
    {
      code: "setHeader(event, HEADER, 1)",
      review: [
        "server/user.ts may set headers this fix cannot read; what a read says of its own answer, as cache-control and etag, is not given to the document",
      ],
    },
    {
      code: 'await fetch("https://api.test/", { headers: { "content-type": "application/json" } })',
      review: [],
    },
    {
      code: 'for (const name of ["etag"]) event.response.headers.set(name, "a")',
      review: [
        "server/user.ts may set headers this fix cannot read; what a read says of its own answer, as cache-control and etag, is not given to the document",
      ],
    },
  ]
  test.each(cases)("$code", async ({ code, review }) => {
    const result = await planned(
      app(USER_LOAD, {
        "server/user.ts": `import { defineHandler, handleCacheHeaders, setHeader, setHeaders } from "hamur/server"

export const getUser = defineHandler({
  method: "GET",
  handler: async (_, { event }) => {
    ${code}
    return { name: "Ada" }
  },
})
`,
      }),
    )
    expect(result.left).toEqual([])
    expect(result.review).toEqual(review.map((line) => `app/pages/me.tsx:1 handler: ${line}`))
  })
})

describe("a load with a lazy read in a page that renders again", () => {
  const load = `import { getUser, listPosts } from "#server"

export const load = async () => ({ user: await getUser(), posts: listPosts() })
`
  const page = (library: string, body: string, imports = "") => `import { useData } from "@hamur/adapter-${library}"
${imports}
export default function Page() {
  const data = useData()
  ${body}
  return <p>{data.user.name}</p>
}
`
  const MEMO: string = "const data = useMemo(() => ({ ...loaded.me, posts: loaded.posts }), [loaded.me, loaded.posts])"
  const PLAIN: string = "const data = { ...loaded.me, posts: loaded.posts }"
  test.each([
    {
      name: "react, handed on",
      page: page("react", "useEffect(() => setShown(data), [data])", 'import { useEffect } from "react"\n'),
      has: [MEMO, 'import { useEffect, useMemo } from "react"'],
    },
    {
      name: "preact, handed on",
      page: page("preact", "show(data)"),
      has: [MEMO, 'import { useMemo } from "preact/hooks"'],
    },
    { name: "react, read by key", page: page("react", "const { posts } = data"), has: [PLAIN] },
    { name: "html, which renders once", page: page("html", "show(data)"), has: [PLAIN] },
  ])("$name", async ({ page, has }) => {
    const { after, left } = await planned(app(load, { "app/pages/me.tsx": page }))
    expect(left).toEqual([])
    for (const text of has) expect(after["app/pages/me.tsx"]).toContain(text)
    expect(after["app/pages/me.tsx"]!.includes("useMemo")).toBe(has.includes(MEMO))
  })
})

describe("params and the query taken apart in the parameter of the load", () => {
  const nested = (load: string): Files => ({
    ...SERVER,
    "app/pages/posts/[id].load.ts": load,
    "app/pages/posts/[id].tsx": mePage(),
    "app/layouts/default.load.ts": USER_LOAD,
    "app/layouts/default.tsx": mePage(),
  })

  test("it moves, and holds no layout back", async () => {
    const { after, left } = await planned(
      nested(`import { getPost } from "#server"

export const load = ({ params: { id } }) => getPost({ id })
`),
    )
    expect(left).toEqual([])
    expect(after["app/pages/posts/[id].tsx"]).toContain('read(getPost, { id: param("id") })')
  })

  test("another name, a default and an object key keep their value", async () => {
    const { after, left } = await planned(
      nested(`import { getPost } from "#server"

export const load = async ({ params: { id: slug }, query: { page = "1" } }) => {
  if (!slug) throw new Error("no post")
  const post = await getPost({ id: slug })
  return { name: post.title, page, id: slug, last: page ? slug : null, path: \`/\${slug}\` }
}
`),
    )
    expect(left).toEqual([])
    const server =
      after["server/pages/posts/id.ts"] ?? Object.entries(after).find(([path]) => path.startsWith("server/pages/"))?.[1]
    expect(server).toContain("if (!params.id) throw")
    expect(server).toContain("await getPost({ id: params.id })")
    expect(server).toContain(
      '{ name: post.title, page: (query.page ?? "1"), id: params.id, last: (query.page ?? "1") ? params.id : null, path: `/${params.id}` }',
    )
  })

  test("a name the body declares again leaves the load file, and no layout", async () => {
    const { left } = await planned(
      nested(`import { getPost } from "#server"

export const load = async ({ params: { id } }) => ({ name: (await getPost({ id })).tags.map((id) => id) })
`),
    )
    expect(left).toEqual([
      "app/pages/posts/[id].load.ts:3 logic: the pattern of load renames, nests or defaults a value; write the names alone",
    ])
  })

  test("a rest may hold parent(), so it holds the layout back", async () => {
    const { left } = await planned(
      nested("export const load = async ({ params, ...rest }) => ({ name: await rest.parent() })\n"),
    )
    expect(left[0]).toBe(
      "app/layouts/default.load.ts:1 handler: app/pages/posts/[id].load.ts takes its data with parent()",
    )
  })
})

test("a value the load only spreads goes to the handler with it", async () => {
  const { after, left } = await planned({
    "app/pages/a.load.ts": `const defaults = { theme: "dark" }

export const load = () => {
  const all = { ...defaults, id: "1" }
  return { all }
}
`,
    "app/pages/a.tsx": `import { useData } from "@hamur/adapter-react"

export default function Page() {
  const { all } = useData<{ all: { theme: string; id: string } }>()
  return <p>{all.theme}</p>
}
`,
  })
  expect(left).toEqual([])
  expect(Object.values(after).join("\n")).toContain('const defaults = { theme: "dark" }')
})

test("a param only the promise reads is no input of the other handler", async () => {
  const { left, after } = await planned({
    "app/pages/posts/[id].load.ts": `const late = async (id: string) => (await fetch("https://api.test/" + id)).text()

export const load = ({ params }) => {
  const id = String(params.id)
  return { title: "Hi", note: late(id) }
}
`,
    "app/pages/posts/[id].tsx": mePage(),
  })
  expect(left).toEqual([])
  expect(after["server/pages/posts/[id].ts"]).toEndWith(`
export const loadPostsId = defineHandler({
  method: "GET",
  handler: () => ({ title: "Hi" }),
})

export const loadPostsIdNote = defineHandler({
  method: "GET",
  input: std.object({ id: std.string() }),
  handler: (params) => {
    const id = String(params.id)
    return late(id)
  },
})
`)
})

test("a value nothing reads that may throw keeps its declaration", async () => {
  const { left, after } = await planned(
    app(`import { getUser, listPosts } from "#server"

export const load = async () => {
  const user = await getUser()
  const name = user.name
  return { title: "Hi", posts: listPosts(name) }
}
`),
  )
  expect(left).toEqual([])
  expect(after["server/pages/me.ts"]).toContain('    const name = user.name\n    return { title: "Hi" }')
})

describe("names of the context", () => {
  test.each([
    { load: "export const load = (ctx) => ({ draft: ctx.draft })\n" },
    { load: "export const load = ({ draft }) => ({ draft })\n" },
  ])("$load reads the draft mode of the request in its handler", async ({ load }) => {
    const { left, after } = await planned(app(load))
    expect(left).toEqual([])
    expect(after["server/pages/me.ts"]).toBe(`import { defineHandler, useDraftMode } from "hamur/server"

export const loadMe = defineHandler({
  method: "GET",
  handler: (_, { event }) => ({ draft: useDraftMode(event).enabled }),
})
`)
  })

  test("a key and a parameter elsewhere in the file are no other value", async () => {
    const { left, after } = await planned({
      ...SERVER,
      "app/pages/posts/[id].load.ts": `import { getPost } from "#server"

const shown = (params: string) => params.trim()

export const load = async (ctx) => ({ params: await shown(ctx.params.id), post: await getPost({ id: ctx.params.id }) })
`,
      "app/pages/posts/[id].tsx": mePage(),
    })
    expect(left).toEqual([])
    expect(after["server/pages/posts/[id].ts"]).toContain(
      "({ params: await shown(params.id), post: await getPost({ id: params.id }) })",
    )
  })

  test("a value of the load under that name leaves the load file", async () => {
    const { left } = await planned(
      app(`export const load = async (ctx) => {
  const event = await fetch("https://api.test/")
  return { draft: ctx.draft, name: event.status }
}
`),
    )
    expect(left).toEqual(["app/pages/me.load.ts:3 local: event of ctx and another event are in one file; rename one"])
  })
})

describe("a load file beside a Markdown page", () => {
  const LOAD = "export const load = async () => ({ at: await Promise.resolve(1) })\n"
  const ENTRIES = 'export const entries = [{ id: "1" }]\n'
  const NO_READS = "a Markdown page has no reads; call useAsyncData in a component the page shows"
  const IN_PAGE = "its entries go in the page: export const entries"
  const RENAME = "a .md page cannot list its paths: rename it to .mdx and export entries there"
  test.each([
    { exported: "load", page: "[id].md", load: LOAD, left: `local: ${NO_READS}` },
    { exported: "load", page: "[id].mdx", load: LOAD, left: `local: ${NO_READS}` },
    { exported: "entries", page: "[id].md", load: ENTRIES, left: `entries: ${RENAME}` },
    { exported: "entries", page: "[id].mdx", load: ENTRIES, left: `entries: ${IN_PAGE}` },
    { exported: "both", page: "[id].md", load: LOAD + ENTRIES, left: `local: ${NO_READS}; ${RENAME}` },
    { exported: "both", page: "[id].mdx", load: LOAD + ENTRIES, left: `local: ${NO_READS}; ${IN_PAGE}` },
  ])("$exported beside $page", async ({ page, load, left }) => {
    const result = await planned({ "app/pages/[id].load.ts": load, [`app/pages/${page}`]: "# Guide\n" })
    expect(result.left).toEqual([`app/pages/[id].load.ts:1 ${left}`])
    expect(result.plan.changes).toEqual([])
  })
})

describe("a load that is one redirect", () => {
  const redirecting = (page: string): Files => ({
    [page.replace(".tsx", ".load.ts")]: `import { redirect } from "hamur/app"

export const load = () => {
  throw redirect("/new")
}
`,
    [page]: "export default () => <h1>Old</h1>\n",
  })

  test("a page with a param answers it with a rule, with the status of redirect()", async () => {
    const { left, after } = await planned(redirecting("app/pages/old/[id].tsx"))
    expect(left).toEqual([])
    expect(after["app/pages/old/[id].tsx"]).toContain('export const meta = { redirect: { to: "/new", status: 302 } }')
  })

  test.each([
    { name: "an app below a path", page: "app/pages/old.tsx", places: { based: true } },
    { name: "a path segment of text and a param", page: "app/pages/v[id].tsx", places: {} },
  ])("$name keeps redirect() in a handler", async ({ page, places }) => {
    const { left, after } = await planned(redirecting(page), places)
    expect(left).toEqual([])
    expect(after[page]).not.toContain("redirect")
    expect(after[page.replace("app/", "server/").replace(".tsx", ".ts")]).toContain('throw redirect("/new")')
  })
})

describe("a query key read as a list", () => {
  const load = (value: string, before = "") => `export const load = async ({ query }) => {
  const answer = await fetch(\`https://api.test/?page=\${query.page}\`)
${before}  return { name: ${value} }
}
`
  test("a cast of what a request answers is none", async () => {
    const { left, plan } = await planned(app(load("(await answer.json()) as string[]")))
    expect(left).toEqual([])
    expect(plan.moved).toHaveLength(1)
  })

  test.each([
    { value: "query.tag as string[]" },
    { value: "(query.tag ?? []) as string[]" },
    { value: "[query.tag].flat()" },
    { value: "tag as string[]", before: "  const tag = query.tag\n" },
  ])("$value is one", async ({ value, before }) => {
    const { left } = await planned(app(load(value, before)))
    expect(left).toHaveLength(1)
    expect(left[0]).toContain("it takes a repeated query key as a list")
  })
})

describe("everyday values that are data", () => {
  test.each([
    {
      name: "the message of an error it caught",
      load: `export const load = async () => {
  try {
    return { name: await (await fetch("https://api.test/")).text() }
  } catch (error) {
    return { name: (error as Error).message }
  }
}
`,
    },
    {
      name: "a list written from itself",
      load: `import { listPosts } from "#server"

export const load = async () => {
  let list = await listPosts()
  list = list.filter((post) => post.title)
  return { name: list }
}
`,
    },
    {
      name: "a date a formatter of the file writes",
      load: `const format = new Intl.DateTimeFormat("en")
const shown = (date: Date) => format.format(date)

export const load = async () => {
  await 0
  return { name: shown(new Date()) }
}
`,
    },
  ])("$name", async ({ load }) => {
    const { left, plan } = await planned(app(load))
    expect(left).toEqual([])
    expect(plan.moved).toHaveLength(1)
  })

  test("a value in parentheses is named whole", async () => {
    const { left } = await planned(app(returning("(api as Api).posts")))
    expect(left[0]).toContain("does not say whether (api as Api).posts gives a promise")
  })
})

describe("a component that reads data, brought by the 404 page", () => {
  const files = (missing: string, more: Files = {}): Files =>
    app(USER_LOAD, {
      "app/components/docs.tsx": `import { useData } from "@hamur/adapter-react"

export function Docs() {
  const { post } = useData<any>()
  return <h1>{post.title}</h1>
}

export function Missing() {
  return <h1>Not found</h1>
}

export const Framed = () => <Docs />
`,
      "app/pages/_not-found.tsx": missing,
      ...more,
    })
  const reason = (root: string) => [
    `app/pages/me.load.ts:1 handler: app/components/docs.tsx, which ${root} brings to the page, reads its data too; hand it on as a prop, or write its reads by hand`,
  ]

  test.each([
    `export { Missing as default } from "../components/docs.tsx"\n`,
    `import { Missing } from "../components/docs.tsx"\n\nexport default () => <Missing />\n`,
  ])("an export the 404 page does not take holds no page back: %s", async (missing) => {
    const result = await planned(files(missing))
    expect(result.left).toEqual([])
    expect(result.after["app/pages/me.load.ts"]).toBeNull()
  })

  test.each([
    `export { Docs as default } from "../components/docs.tsx"\n`,
    `export { Framed as default } from "../components/docs.tsx"\n`,
    `import * as docs from "../components/docs.tsx"\n\nexport default () => <docs.Missing />\n`,
    `import { Missing } from "../components/docs.tsx"\n\nexport const more = () => import("../components/docs.tsx")\nexport default () => <Missing />\n`,
  ])("one it takes, or may take, does, and the line names the 404 page: %s", async (missing) => {
    const result = await planned(files(missing))
    expect(result.left).toEqual(reason("app/pages/_not-found.tsx"))
    expect(result.plan.changes).toEqual([])
  })

  test("so does another file of the 404 page that takes it", async () => {
    const result = await planned(
      files(
        `import { Missing } from "../components/docs.tsx"\nimport { Frame } from "../components/frame.tsx"\n\nexport default () => <Frame><Missing /></Frame>\n`,
        { "app/components/frame.tsx": `export { Docs as Frame } from "./docs.tsx"\n` },
      ),
    )
    expect(result.left).toEqual(reason("app/pages/_not-found.tsx"))
  })
})

describe("a use of LoaderData", () => {
  const TITLE = `import type { LoaderData } from "hamur/app"

type Post = LoaderData<"index">["post"]
export function Title({ post, name }: { post: Post; name: LoaderData<"index">["name"] }) {
  return <h1>{post.title}{name}</h1>
}
`
  const VUE = `<script setup lang="ts">
import type { LoaderData as Data } from "hamur/app"
defineProps<{ post: Data<"index"> }>()
</script>
`
  const REASON =
    "LoaderData is gone; write Awaited<ReturnType<typeof handler>> with the handler of #server that gives the value"

  test.each([
    ["beside a load file that moves", app(USER_LOAD)],
    ["once no load file is left", {}],
  ])("%s is listed with its line", async (_, files) => {
    const { plan } = await planned({
      ...files,
      "app/components/Title.tsx": TITLE,
      "app/components/Title.vue": VUE,
      "app/components/own.ts": "export type LoaderData = string\n",
    })
    expect(plan.types).toEqual([
      { path: "app/components/Title.tsx", line: 3, reason: REASON },
      { path: "app/components/Title.tsx", line: 4, reason: REASON },
      { path: "app/components/Title.vue", line: 3, reason: REASON },
    ])
    expect(withReads({ changes: [], fixed: [], left: [] }, plan).left).toHaveLength(3)
  })
})

test("a second run finishes a page that is written and has a component with a data prop", async () => {
  const { left, after } = await planned(
    app(USER_LOAD, {
      "app/pages/me.tsx": `import { useData, read } from "@hamur/adapter-react"
import { getUser } from "#server"

export const reads = { user: read(getUser) }

const Card = ({ data }) => <p>{data.name}</p>

export default function Page() {
  const { user: data } = useData(reads)
  return <Card data={data} />
}
`,
    }),
  )
  expect(left).toEqual([])
  expect(after).toEqual({ "app/pages/me.load.ts": null })
})

test.each(WRITTEN)(
  "$name: a run that stopped after any of its files is finished by a second one",
  async ({ files }) => {
    const { dir, plan } = await planned({ ...SERVER, ...files })
    await writePlan(dir, plan, "upgrade")
    const written = async (root: string) =>
      Object.fromEntries(
        await Promise.all(
          plan.changes.map(async ({ path }) => [
            path,
            existsSync(join(root, path)) ? await readFile(join(root, path), "utf8") : null,
          ]),
        ),
      )
    const whole = await written(dir)
    for (let count = 1; count < plan.changes.length; count++) {
      const half = await tree({ ...SERVER, ...files })
      await writePlan(half, { ...plan, changes: plan.changes.slice(0, count) }, "upgrade")
      const second = await planReads(half, PLACES)
      expect(second.left).toEqual([])
      await writePlan(half, second, "upgrade")
      expect(await written(half)).toEqual(whole)
    }
  },
)

test("a load file whose handler file has other code is left", async () => {
  const load =
    'import { getUser } from "#server"\n\nexport const load = async () => {\n  const user = await getUser()\n  return { name: user.name }\n}\n'
  const { left, plan } = await planned({
    ...SERVER,
    "app/pages/me.tsx":
      'import { useData } from "@hamur/adapter-react"\n\nexport default () => <p>{useData().name}</p>\n',
    "app/pages/me.load.ts": load,
    "server/pages/me.ts": "export const other = 1\n",
  })
  expect(left).toEqual(["app/pages/me.load.ts:1 logic: server/pages/me.ts is there already"])
  expect(plan.changes).toEqual([])
})

test("a load file of a layer is listed, and the app's own still moves", async () => {
  const files = {
    ...SERVER,
    "app/pages/me.tsx":
      'import { useData } from "@hamur/adapter-react"\n\nexport default () => <p>{useData().name}</p>\n',
    "app/pages/me.load.ts": LOAD,
    "layers/base/app/pages/old.load.ts": LOAD,
  }
  const dir = await tree(files)
  const plan = await planReads(dir, { ...PLACES, layers: [join(dir, "layers/base/app")] })
  expect(plan.moved).toHaveLength(1)
  expect(plan.left.map(({ path, reason }) => `${path}: ${reason}`)).toEqual([
    "layers/base/app/pages/old.load.ts: it is in a layer; run hamur upgrade --fix in the folder of the layer",
  ])
})

test("a root behind a link gives the same paths", async () => {
  const dir = await tree({ ...app(USER_LOAD), "layers/base/app/pages/old.load.ts": LOAD })
  const link = `${dir}-link`
  await symlink(dir, link)
  made.push(link)
  const plan = await planReads(link, { ...PLACES, layers: [join(link, "layers/base/app")] })
  expect(plan.moved).toHaveLength(1)
  expect(plan.left.map(({ path }) => path)).toEqual(["layers/base/app/pages/old.load.ts"])
})

test("a file another fix changes too goes from what it was to what both leave", async () => {
  const page = 'import { useData } from "@hamur/adapter-react"\n\nexport default () => <p>{useData().name}</p>\n'
  const dir = await tree({ ...SERVER, "app/pages/me.tsx": page, "app/pages/me.load.ts": LOAD })
  const edited = page.replace("<p>", "<b>").replace("</p>", "</b>")
  const change = { path: "app/pages/me.tsx", to: "app/pages/me.tsx", before: page, after: edited }
  const reads = await planReads(dir, PLACES, new Map([[change.path, edited]]))
  const plan = withReads({ changes: [change], fixed: [{ id: "old", uses: 1, files: 1 }], left: [] }, reads)
  expect(plan.changes.map(({ path }) => path)).toEqual(["app/pages/me.tsx", "app/pages/me.load.ts"])
  expect(plan.changes[0]!.before).toBe(page)
  expect(plan.changes[0]!.after).toContain("<b>{useData(reads).user.name}</b>")
  expect(plan.fixed).toEqual([
    { id: "old", uses: 1, files: 1 },
    { id: "load-file", uses: 1, files: 2 },
  ])
})
