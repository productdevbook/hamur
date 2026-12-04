import { createError, defineResolvers } from "hamur/server"

const notes = [
  { id: "1", text: "Hello from GraphQL", likes: 0 },
  { id: "2", text: "Schema first, no client library", likes: 0 },
  { id: "3", text: "Resolvers live in server/graphql", likes: 0 },
]

export default defineResolvers({
  Query: {
    notes: () => notes,
    note: (_parent, { id }) => notes.find((note) => note.id === id) ?? null,
  },
  Mutation: {
    likeNote: (_parent, { id }) => {
      const note = notes.find((entry) => entry.id === id)
      if (!note) throw createError({ status: 404, message: `No note ${id}` })
      note.likes++
      return note
    },
  },
})
