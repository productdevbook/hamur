import { readFileSync } from "node:fs"
import { join } from "node:path"

export interface Issue {
  title: string
  body: string
}

export interface WatchOptions {
  root: string
  repo: string
  token?: string
  dryRun?: boolean
  fetch?: typeof fetch
  log?: (line: string) => void
}

const SPEC_FILE = "packages/hamur/src/server/graphql/spec.ts"
const TARGETS = [
  { constant: "GRAPHQL_SPEC_EDITION", title: "GraphQL spec", index: "https://spec.graphql.org/" },
  { constant: "GRAPHQL_OVER_HTTP_EDITION", title: "GraphQL over HTTP", index: "https://http-spec.graphql.org/" },
]
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]
const EDITION_LINK =
  /href="\.\/((?:January|February|March|April|May|June|July|August|September|October|November|December)(\d{4}))"/g

function fail(message: string): never {
  throw new Error(message)
}

export function editionKey(edition: string): number {
  const match = /^([A-Za-z]+)(\d{4})$/.exec(edition)
  const month = match ? MONTHS.indexOf(match[1]!) : -1
  if (!match || month < 0) fail("Not a GraphQL spec edition name: " + edition)
  return Number(match[2]) * 12 + month
}

export function parseEditions(html: string, url = TARGETS[0]!.index): string[] {
  const editions = [...new Set([...html.matchAll(EDITION_LINK)].map((match) => match[1]!))]
  if (!editions.length) fail("No edition link found in the index at " + url + "; its markup changed")
  return editions.sort((a, b) => editionKey(b) - editionKey(a))
}

function readConstant(source: string, name: string): string {
  const match = new RegExp("export const " + name + ' = "([^"]+)"').exec(source)
  if (!match) fail(SPEC_FILE + " has no exported " + name)
  return match[1]!
}

async function getText(doFetch: typeof fetch, url: string, init?: RequestInit): Promise<string> {
  let response: Response
  try {
    response = await doFetch(url, init)
  } catch (error) {
    return fail("Could not reach " + url + ": " + (error instanceof Error ? error.message : String(error)))
  }
  if (!response.ok) fail(url + " answered " + response.status)
  return response.text()
}

export async function findIssues(options: WatchOptions): Promise<Issue[]> {
  const doFetch = options.fetch ?? fetch
  const source = readFileSync(join(options.root, SPEC_FILE), "utf8")
  const issues: Issue[] = []
  for (const target of TARGETS) {
    const current = readConstant(source, target.constant)
    const newest = parseEditions(await getText(doFetch, target.index), target.index)[0]!
    if (editionKey(newest) <= editionKey(current)) continue
    issues.push({
      title: target.title + " " + newest + " published",
      body:
        target.index +
        newest +
        " is published; `" +
        target.constant +
        "` in `" +
        SPEC_FILE +
        "` is `" +
        current +
        "`.\n\nDiff the two editions' tags and read the changelog, make the server follow every normative change, put the new edition's examples and counter-examples into the conformance cases under `tests/graphql/`, and set `" +
        target.constant +
        "` to `" +
        newest +
        "`.",
    })
  }
  return issues
}

async function api(options: WatchOptions, path: string, init: RequestInit = {}): Promise<unknown> {
  const doFetch = options.fetch ?? fetch
  const headers = {
    accept: "application/vnd.github+json",
    authorization: "Bearer " + (options.token ?? ""),
    "content-type": "application/json",
  }
  const url = "https://api.github.com/repos/" + options.repo + path
  let response: Response
  try {
    response = await doFetch(url, { ...init, headers })
  } catch (error) {
    return fail("Could not reach " + url + ": " + (error instanceof Error ? error.message : String(error)))
  }
  if (!response.ok) fail(url + " answered " + response.status)
  return response.json()
}

export async function watch(options: WatchOptions): Promise<Issue[]> {
  const log = options.log ?? ((line: string) => process.stdout.write(line + "\n"))
  const issues = await findIssues(options)
  if (options.dryRun) {
    for (const issue of issues) log(issue.title + "\n\n" + issue.body + "\n")
    return issues
  }
  if (!issues.length) {
    log("GraphQL spec and GraphQL over HTTP are up to date.")
    return issues
  }
  if (!options.token) fail("GITHUB_TOKEN is not set")
  const open = (await api(options, "/issues?state=open&per_page=100")) as { title: string }[]
  const opened: Issue[] = []
  for (const issue of issues) {
    if (open.some((existing) => existing.title === issue.title)) {
      log("An open issue already has the title: " + issue.title)
      continue
    }
    await api(options, "/issues", {
      method: "POST",
      body: JSON.stringify({ title: issue.title, body: issue.body, labels: ["type: feature"] }),
    })
    log("Opened: " + issue.title)
    opened.push(issue)
  }
  return opened
}

if (import.meta.main) {
  const repo = process.env.GITHUB_REPOSITORY ?? "productdevbook/hamur"
  try {
    await watch({
      root: join(import.meta.dir, ".."),
      repo,
      token: process.env.GITHUB_TOKEN,
      dryRun: process.argv.includes("--dry-run"),
    })
  } catch (error) {
    process.stderr.write("check-graphql-spec: " + (error instanceof Error ? error.message : String(error)) + "\n")
    process.exit(1)
  }
}
