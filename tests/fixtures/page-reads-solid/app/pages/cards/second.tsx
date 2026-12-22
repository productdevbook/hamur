import { read, useData } from "@hamur/adapter-solid"
import { getPost } from "#server"
import PostCard from "../../components/PostCard.tsx"

export const meta = { layout: false }

export const reads = { post: read(getPost, { id: "second", view: "full" }) }

export default function SecondCard() {
  const data = useData(reads)
  return <PostCard post={data().post} />
}
