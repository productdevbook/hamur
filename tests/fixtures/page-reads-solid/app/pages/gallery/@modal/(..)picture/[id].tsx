import { param, read, useData } from "@hamur/adapter-solid"
import { getSection } from "#server"

export const reads = { section: read(getSection, { id: param("id") }) }

export default function PictureModal() {
  const data = useData(reads)
  return <p>{`Over the gallery: ${data().section.name}`}</p>
}
