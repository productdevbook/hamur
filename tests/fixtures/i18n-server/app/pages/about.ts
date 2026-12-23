import { useData, read } from "@hamur/adapter-html"
import { loadAbout } from "#server"

export const reads = { about: read(loadAbout) }

export default function About(): string {
  return `<h1>About ${useData(reads).about.locale}</h1>`
}
