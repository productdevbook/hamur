import { component$ } from "@qwik.dev/core"
import { Await, param, read, searchParam, useData, useHead, useResponseHeader } from "@hamur/adapter-qwik"
import { getPost, getVisit, listComments } from "#server"
import Comments from "../../components/Comments.tsx"
import { reads as sectionReads } from "../../layouts/section.tsx"

export const meta = { layout: "section", rules: { stream: true } }

export const reads = {
  post: read(getPost, { id: param("id"), view: searchParam("view") }),
  visit: read(getVisit),
  comments: read(listComments, { id: param("id") }, { lazy: true }),
}

const renders = { count: 0 }

export default component$(() => {
  const data = useData(reads)
  const section = useData(sectionReads)
  useHead({ title: data.value.post.title })
  const [, count] = useResponseHeader("x-renders")
  count(String(++renders.count))
  return (
    <main>
      <h1>{data.value.post.title}</h1>
      <p>{`View: ${data.value.post.view}, visit ${data.value.visit.run}`}</p>
      <p>{`Above: ${section.value.post.name}`}</p>
      <Await value={data.value.comments} fallback={<p>Comments on their way</p>}>
        <Comments list={data.value.comments} />
      </Await>
    </main>
  )
})
