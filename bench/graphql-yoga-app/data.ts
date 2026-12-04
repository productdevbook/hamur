export const users = Array.from({ length: 5 }, (_, i) => ({ id: String(i + 1), name: `Author ${i + 1}` }))

export const posts = Array.from({ length: 20 }, (_, i) => ({
  id: String(i + 1),
  title: `Post ${i + 1}`,
  author: users[i % users.length]!,
}))
