import { Await, param, read, searchParam, useData, useHead, useResponseHeader } from "@hamur/adapter-solid"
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
  const data = useData(reads)
  const section = useData(sectionReads)
  useHead(() => ({ title: data().post.title }))
  const [, count] = useResponseHeader("x-renders")
  count(String(++renders))
  return (
    <main>
      <h1>{data().post.title}</h1>
      <p>{`View: ${data().post.view}, visit ${data().visit.run}`}</p>
      <p>{`Above: ${section().post.name}`}</p>
      <Await resolve={data().comments} fallback={<p>Comments on their way</p>}>
        {(list) => <p>{list.join()}</p>}
      </Await>
    </main>
  )
}
