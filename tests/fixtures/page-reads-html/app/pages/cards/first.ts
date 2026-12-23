import { read, useData } from "@hamur/adapter-html"
import { getPost } from "#server"
import PostCard from "../../components/PostCard.ts"

export const meta = { layout: false }

export const reads = { post: read(getPost, { id: "first" }) }

export default function FirstCard(): string {
  return PostCard({ post: useData(reads).post })
}
