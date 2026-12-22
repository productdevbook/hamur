import { Await, param, read, searchParam, useData, useHead, useResponseHeader } from "@hamur/adapter-preact"
import { getPost, getVisit, listComments } from "#server"
import { reads as sectionReads } from "../../layouts/section.tsx"

export const meta = { layout: "section", rules: { stream: true } }

export const reads = {
  post: read(getPost, { id: param("id"), view: searchParam("view") }),
  visit: read(getVisit),
  comments: read(listComments, { id: param("id") }, { lazy: true }),
}

let renders = 0

export default function Post() {
  const { post, visit, comments } = useData(reads)
  const section = useData(sectionReads)
  useHead({ title: post.title })
  const [, count] = useResponseHeader("x-renders")
  count(String(++renders))
  return (
    <main>
      <h1>{post.title}</h1>
      <p>{`View: ${post.view}, visit ${visit.run}`}</p>
      <p>{`Above: ${section.post.name}`}</p>
      <Await resolve={comments} fallback={<p>Comments on their way</p>}>
        {(list) => <p>{list.join()}</p>}
      </Await>
    </main>
  )
}
