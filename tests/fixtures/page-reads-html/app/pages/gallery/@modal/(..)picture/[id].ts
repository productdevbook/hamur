import { param, read, useData } from "@hamur/adapter-html"
import { getSection } from "#server"

export const reads = { section: read(getSection, { id: param("id") }) }

export default function PictureModal(): string {
  return `<p>Over the gallery: ${useData(reads).section.name}</p>`
}
