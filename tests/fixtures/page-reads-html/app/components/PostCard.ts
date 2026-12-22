import { Link } from "@hamur/adapter-html"

export default function PostCard({ post }: { post: { title: string; view: string } }): string {
  return `<main><h1>${post.title}</h1><p>View: ${post.view}</p>${Link({ to: "/cards/second", children: "Second card" })}</main>`
}
