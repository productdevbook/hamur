import { useAsyncData, useHead, useRoute } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import { getPost } from "#server"
import auth from "../middleware/auth.ts"

export const meta = { layout: "blog", middleware: auth } satisfies PageMeta

export default function Post() {
  const { slug } = useRoute().params
  const { data } = useAsyncData(getPost, () => ({ id: slug as string }))
  useHead({ title: data?.title ?? "Post" })
  return <h1>{data?.title}</h1>
}
