import { useData } from "@hamur/adapter-react"
import { param, read, searchParam } from "hamur/app"
import { listArchive } from "#server"

export const entries = [{ year: "2025" }, { year: "2026" }, { year: "2026", page: "2" }]
export const reads = { archive: read(listArchive, { year: param("year"), page: searchParam("page") }) }

export default function Archive() {
  const { archive } = useData(reads)
  return (
    <ul>
      {archive.titles.map((title) => (
        <li key={title}>{title}</li>
      ))}
    </ul>
  )
}
