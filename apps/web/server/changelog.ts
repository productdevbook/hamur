import { defineHandler, notFound, useRuntimeConfig } from "hamur/server"
import type { MdElement, MdNode } from "hamur/markdown"
import { parseMarkdown } from "hamur/markdown"
import { childrenOf } from "../lib/ast.ts"
import { readChangelog, releaseSlug } from "../lib/changelog.ts"
import type { Changelog, Release } from "../lib/changelog.ts"

type Context = Parameters<typeof useRuntimeConfig>[0]

export const changelogOf = (event: Context): Changelog =>
  readChangelog((useRuntimeConfig(event) as unknown as { changelog: string }).changelog)

export const getChangelog = defineHandler({
  method: "GET",
  handler: (_, { event }) => changelogOf(event),
})

export const listVersions = defineHandler({
  method: "GET",
  handler: (_, { event }) => changelogOf(event).releases.map(({ version }) => ({ version: releaseSlug(version) })),
})

export interface ReleasePage {
  release: Release
  /** The version before it. */
  before?: string
  after?: string
  /** What the release is about, then how to move an app to it. */
  text: MdNode[]
}

/** The notes link the site by its public address; a build of another address keeps its readers. */
const SITE = /https:\/\/server\.hamur\.dev(?=\/)/g

export const getRelease = defineHandler({
  method: "GET",
  async handler({ version }: { version: string }, { event }): Promise<ReleasePage> {
    const { releases } = changelogOf(event)
    const at = releases.findIndex((release) => releaseSlug(release.version) === version)
    const release = releases[at] ?? notFound()
    const guide = release.guide
      .replace(/^### .*\n+(?=####)/gm, "")
      .replace(/^#### /gm, "## ")
      .replace(/^### /gm, "## ")
    const { ast } = await parseMarkdown(`${release.summary}\n\n${guide}`.replace(SITE, ""))
    const [before, after] = [releases[at + 1]?.version, releases[at - 1]?.version]
    return {
      release,
      ...(before ? { before } : {}),
      ...(after ? { after } : {}),
      text: childrenOf(ast as unknown as MdElement),
    }
  },
})
