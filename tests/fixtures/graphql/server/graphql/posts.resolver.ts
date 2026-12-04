export default {
  Query: {
    posts: () => [{ id: "1", title: "Hello" }],
    post: (_parent: unknown, { id }: { id: string }) => ({ id, title: "Hello" }),
  },
}
