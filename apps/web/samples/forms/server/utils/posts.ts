export interface Post {
  id: string
  title: string
  body: string
}

export interface Comment {
  id: number
  text: string
}

export const posts = new Map<string, Post>([
  ["hello", { id: "hello", title: "Hello", body: "First post" }],
  ["second", { id: "second", title: "Second", body: "More to read" }],
])

export const comments = new Map<string, Comment[]>([["hello", [{ id: 1, text: "Welcome" }]]])
