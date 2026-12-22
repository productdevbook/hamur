import { Component } from "@angular/core"
import {
  injectData,
  injectDeferred,
  injectHead,
  injectResponseHeader,
  param,
  read,
  searchParam,
} from "@hamur/adapter-angular"
import { getPost, getVisit, listComments } from "#server"
import { reads as sectionReads } from "../../layouts/section.ts"

export const meta = { layout: "section", rules: { stream: true } }

export const reads = {
  post: read(getPost, { id: param("id"), view: searchParam("view") }),
  visit: read(getVisit),
  comments: read(listComments, { id: param("id") }, { lazy: true }),
}

let renders = 0

@Component({
  template: `<main>
    <h1>{{ data().post.title }}</h1>
    <p>View: {{ data().post.view }}, visit {{ data().visit.run }}</p>
    <p>Above: {{ section().post.name }}</p>
    @if (comments.hasValue()) {
      <p>{{ comments.value().join() }}</p>
    } @else {
      <p>Comments on their way</p>
    }
  </main>`,
})
export default class Post {
  readonly data = injectData(reads)
  readonly section = injectData(sectionReads)
  readonly comments = injectDeferred(this.data().comments)

  constructor() {
    injectHead(() => ({ title: this.data().post.title }))
    injectResponseHeader("x-renders").set(String(++renders))
  }
}
