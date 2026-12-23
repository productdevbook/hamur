import { param, read, searchParam, useData } from "@hamur/adapter-html"
import { listArchive } from "#server"

export const meta = { layout: false, dynamicParams: false }

export const entries = [{ year: "2025" }, { year: "2026" }, { year: "2026", page: "2" }]

export const reads = { archive: read(listArchive, { year: param("year"), page: searchParam("page") }) }

export default function Archive(): string {
  return `<main><h1>Archive</h1><p>${useData(reads).archive.title}</p></main>`
}
