import type { PageEntry } from "@hamur/content"
import { queryCollection } from "@hamur/content/query"

export interface Post extends PageEntry {
  date: string
}

export interface PostSummary {
  title: string
  description: string
  path: string
  date: string
}

export async function listPosts(): Promise<PostSummary[]> {
  const posts = await queryCollection<Post>("blog").order("date", "DESC").all()
  return posts.map((post) => ({
    title: post.title ?? "",
    description: post.description ?? "",
    path: post.path,
    date: String(post.date),
  }))
}
