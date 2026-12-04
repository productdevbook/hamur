import { defineHandler } from "hamur/server"
import { schema } from "../forms/server/utils/schema.ts"
import { getAccount, getPost, listMyPosts, type AccountDTO, type PostDTO } from "./dal.ts"

const postOutput = schema<PostDTO>(
  {
    type: "object",
    properties: {
      id: { type: "string" },
      title: { type: "string" },
      body: { type: "string" },
      mine: { type: "boolean" },
    },
  },
  (value) => {
    const { id, title, body, mine } = value as PostDTO
    return { value: { id, title, body, mine } }
  },
)

const accountOutput = schema<AccountDTO>(
  { type: "object", properties: { id: { type: "string" }, name: { type: "string" }, email: { type: "string" } } },
  (value) => {
    const { id, name, email } = value as AccountDTO
    return { value: { id, name, email } }
  },
)

export const post = defineHandler({
  method: "GET",
  output: postOutput,
  handler: ({ id }: { id: string }, { event }) => getPost(event, id),
})

export const myPosts = defineHandler({
  method: "GET",
  handler: (_, { event }) => listMyPosts(event),
})

export const account = defineHandler({
  method: "GET",
  output: accountOutput,
  handler: (_, { event }) => getAccount(event),
})
