import { mkdir, rm } from "node:fs/promises"
import { join } from "node:path"

const OUT = join(import.meta.dir, "../lib/sponsors-data.ts")
const AVATARS = join(import.meta.dir, "../public/sponsors")
const ACCOUNT = "productdevbook"

const QUERY = `{ user(login: "${ACCOUNT}") { sponsors(first: 100) { nodes { ... on User { login name avatarUrl } ... on Organization { login name avatarUrl } } } } }`

const proc = Bun.spawn(["gh", "api", "graphql", "-f", `query=${QUERY}`], { stdout: "pipe", stderr: "pipe" })
const [stdout, stderr, code] = await Promise.all([
  new Response(proc.stdout).text(),
  new Response(proc.stderr).text(),
  proc.exited,
])
if (code !== 0) throw new Error(`gh api graphql failed\n${stderr}`)
const nodes = (
  JSON.parse(stdout) as {
    data: { user: { sponsors: { nodes: Array<{ login: string; name: string | null; avatarUrl: string }> } } }
  }
).data.user.sponsors.nodes

await rm(AVATARS, { recursive: true, force: true })
await mkdir(AVATARS, { recursive: true })
const sponsors = []
for (const node of nodes) {
  const url = new URL(node.avatarUrl)
  url.searchParams.set("s", "64")
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${response.status} ${url}`)
  const ext = response.headers.get("content-type") === "image/jpeg" ? "jpg" : "png"
  await Bun.write(join(AVATARS, `${node.login}.${ext}`), await response.arrayBuffer())
  sponsors.push({ login: node.login, name: node.name ?? node.login, avatar: `/sponsors/${node.login}.${ext}` })
}

const source = `export interface Sponsor {
  login: string;
  name: string;
  avatar: string;
}

export const SPONSORS: { generatedAt: string; sponsors: Sponsor[] } = ${JSON.stringify({ generatedAt: new Date().toISOString(), sponsors }, null, 2)};
`
await Bun.write(OUT, source)
console.log(`${sponsors.length} sponsors -> ${OUT}`)
