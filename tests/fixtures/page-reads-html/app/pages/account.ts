import { read, useData } from "@hamur/adapter-html"
import { getMe } from "#server"

export const meta = { layout: false }

export const reads = { me: read(getMe) }

export default function Account(): string {
  return `<main><h1>Account of ${useData(reads).me.user}</h1></main>`
}
