import type { PageMeta } from "hamur/app"

export const meta = { scripts: false } satisfies PageMeta

export default function Plain(): string {
  return `<main><h1>No scripts</h1></main>`
}
