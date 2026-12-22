import { useData, read } from "@hamur/adapter-react"
import { loadAbout } from "#server"

export const reads = { about: read(loadAbout) }

export default function About() {
  const { about: data } = useData(reads)
  return <h1>About {data.locale}</h1>
}
