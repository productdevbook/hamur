export {}

declare module "#server" {
  export const subscribe: typeof import("../migrate-next/server/subscribe.ts").subscribe
  export const createPost: typeof import("../migrate-tanstack/server/posts.ts").createPost
  export function pageTodos(input: {
    cursor?: string
    limit?: number
  }): Promise<{ items: Array<{ id: number; title: string }>; nextCursor: string | null }>
}
