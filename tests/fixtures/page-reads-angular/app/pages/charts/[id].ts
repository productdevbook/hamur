import { Component } from "@angular/core"
import { injectData, param, read } from "@hamur/adapter-angular"
import { getPost } from "#server"

export const meta = { ssr: "data-only", layout: false }

export const reads = { post: read(getPost, { id: param("id") }) }

@Component({
  template: `<main>
    <h1>Chart of {{ data().post.title }}</h1>
  </main>`,
})
export default class Chart {
  readonly data = injectData(reads)
}
