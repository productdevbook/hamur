import type { DevtoolsRead } from "hamur/app"
import type { DevRouteTable } from "hamur/kit"

type Page = DevRouteTable["pages"][number]
type DeclaredRead = NonNullable<Page["reads"]>[number]

/** A localized copy of a page, `posts___tr`, declares the reads of its page. */
const baseName = (name: string): string => name.split("___", 1)[0]!

/** The input of a read as its page writes it: `{"id":param("id")}`. */
export function declaredInput(input: unknown): string {
  if (input === undefined) return ""
  return JSON.stringify(input)
    .replace(/\{"~p":("(?:[^"\\]|\\.)*")\}/g, (_, name: string) => `param(${name})`)
    .replace(/\{"~s":("(?:[^"\\]|\\.)*")\}/g, (_, name: string) => `searchParam(${name})`)
}

/** When a read starts, with the reason for one that waits. */
export const startText = ({ start, reason }: Pick<DeclaredRead, "start" | "reason">): string =>
  reason === undefined ? start : `${start}: ${reason}`

/** What the build knows of each of `reads`, those of the page `current` first: a layout's read may start later under another page. */
export function declaredReads(
  reads: DevtoolsRead[],
  pages: Page[],
  current: string,
): Array<{ read: DevtoolsRead; declared?: DeclaredRead }> {
  const own = pages.find(({ name }) => name === baseName(current))
  const all = [...(own?.reads ?? []), ...pages.flatMap((page) => page.reads ?? [])]
  return reads.map((read) => {
    const declared = all.find(({ level, name }) => name === read.name && baseName(level) === baseName(read.level))
    return declared ? { read, declared } : { read }
  })
}
