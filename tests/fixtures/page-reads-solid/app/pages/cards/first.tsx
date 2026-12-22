import { read, useData } from "@hamur/adapter-solid"
import { getPost } from "#server"
import PostCard from "../../components/PostCard.tsx"

export const meta = { layout: false }

export const reads = { post: read(getPost, { id: "first" }) }

export default function FirstCard() {
  const data = useData(reads)
  return <PostCard post={data().post} />
}
