import { Component } from "@angular/core"
import { injectData, param, read, searchParam } from "@hamur/adapter-angular"
import { listArchive } from "#server"

export const meta = { layout: false, dynamicParams: false }

export const entries = [{ year: "2025" }, { year: "2026" }, { year: "2026", page: "2" }]

export const reads = { archive: read(listArchive, { year: param("year"), page: searchParam("page") }) }

@Component({
  template: `<main>
    <h1>Archive</h1>
    <p>{{ data().archive.title }}</p>
  </main>`,
})
export default class Archive {
  readonly data = injectData(reads)
}
