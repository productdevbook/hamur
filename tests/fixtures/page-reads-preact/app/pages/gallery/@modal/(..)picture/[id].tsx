import { param, read, useData } from "@hamur/adapter-preact"
import { getSection } from "#server"

export const reads = { section: read(getSection, { id: param("id") }) }

export default function PictureModal() {
  const { section } = useData(reads)
  return <p>{`Over the gallery: ${section.name}`}</p>
}
