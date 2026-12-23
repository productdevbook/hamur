import { read, useData } from "@hamur/adapter-html"
import { getMe, loadHome } from "#server"

export const reads = { home: read(loadHome), me: read(getMe) }

export default function Home(): string {
  const { home, me } = useData(reads)
  return `<main><p id="line">${[home.user.runs, me.hits, ...home.lookups].join(" ")}</p></main>`
}
