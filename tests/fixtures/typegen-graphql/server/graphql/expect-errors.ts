import { $graphql } from "hamur/app"
import { EmptyPost, PostPage, RenamePost, Search } from "#hamur/graphql-operations"
import { defineResolvers } from "hamur/server"

export const wrongArgument = defineResolvers({
  Query: {
    // @ts-expect-error `id` of PostRef is a string
    post: (_parent, { ref }: { ref: { id: number } }) => null,
  },
})

export const wrongResult = defineResolvers({
  Post: {
    // @ts-expect-error `title` is a String!
    title: () => 42,
  },
})

export const misspelledField = defineResolvers({
  Post: {
    // @ts-expect-error Post has no field `titel`
    titel: () => "Hello",
  },
})

export const modelMismatch = defineResolvers({
  Query: {
    // @ts-expect-error GraphQLModels maps Post to PostRow, which needs authorId
    posts: () => [{ id: "1", title: "Hello", tags: [], status: "DRAFT" as const, publishedAt: null }],
  },
})

export const subscriptionAsFunction = defineResolvers({
  Subscription: {
    // @ts-expect-error a subscription field is { subscribe, resolve? }
    count: () => 1,
  },
})

export const wrongEvent = defineResolvers({
  Subscription: {
    // @ts-expect-error without resolve, each event carries the field: { count: number }
    count: {
      subscribe: async function* () {
        yield { count: "one" }
      },
    },
  },
})

export const wrongResolve = defineResolvers({
  Subscription: {
    count: {
      subscribe: async function* () {
        yield 1
      },
      // @ts-expect-error `count` is an Int!
      resolve: () => "two",
    },
  },
})

export const wrongSubscriptionArgument = defineResolvers({
  Subscription: {
    postRenamed: {
      // @ts-expect-error `id` is an ID, a string
      subscribe: async function* (_parent, { id }: { id: number }) {
        yield {
          postRenamed: {
            id: String(id),
            title: "",
            authorId: "",
            tags: [],
            status: "DRAFT" as const,
            publishedAt: null,
          },
        }
      },
    },
  },
})

export async function operations(): Promise<void> {
  const page = await $graphql(PostPage, { ref: { id: "1" } })
  const title: string | undefined = page.data?.post?.title
  const publishedAt: string | null | undefined = page.data?.post?.publishedAt
  const tags: string[] | undefined = page.data?.post?.tags
  const found = await $graphql(Search, { text: "Hello" }, { method: "GET" })
  for (const result of found.data?.search ?? []) {
    const label: string = result.__typename === "Post" ? result.title : result.name
    void label
  }
  void [title, publishedAt, tags]

  const empty = await $graphql(EmptyPost, { ref: { id: "1" } })
  const nothing: Record<never, never> | null | undefined = empty.data?.post
  void nothing
  // @ts-expect-error an empty selection set has no property to read
  void empty.data?.post?.title

  // @ts-expect-error `id` of PostRef is a string
  await $graphql(PostPage, { ref: { id: 1 } })
  // @ts-expect-error PostPage needs its `ref` variable
  await $graphql(PostPage)
  // @ts-expect-error RenamePostInput has no field `name`
  await $graphql(RenamePost, { input: { id: "1", name: "x" } })
}
