import { read, useData } from "@hamur/adapter-html"
import { useSearchCollection } from "@hamur/content/html"

async function searchIntro() {
  try {
    await useSearchCollection("docs").search("intro")
    return { code: "none" }
  } catch (error) {
    return { code: (error as { code?: string }).code }
  }
}

export const reads = { search: read(searchIntro) }

export default function Page(): string {
  return `<main><h1>On the server</h1><p id="code">${useData(reads).search.code}</p></main>`
}
