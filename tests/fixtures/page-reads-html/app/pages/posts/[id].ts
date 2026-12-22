import { Await, param, read, searchParam, useData, useHead, useResponseHeader } from "@hamur/adapter-html"
import { getPost, getVisit, listComments } from "#server"
import { reads as sectionReads } from "../../layouts/section.ts"

export const meta = { layout: "section", rules: { stream: true } }

export const reads = {
  post: read(getPost, { id: param("id"), view: searchParam("view") }),
  visit: read(getVisit),
  comments: read(listComments, { id: param("id") }, { lazy: true }),
}

let renders = 0

export default function Post(): string {
  const { post, visit, comments } = useData(reads)
  const section = useData(sectionReads)
  useHead({ title: post.title })
  useResponseHeader("x-renders").value = String(++renders)
  const shown = Await(comments, {
    fallback: "<p>Comments on their way</p>",
    then: (list) => `<p>${list.join()}</p>`,
  })
  return `<main><h1>${post.title}</h1><p>View: ${post.view}, visit ${visit.run}</p><p>Above: ${section.post.name}</p>${shown}</main>`
}
