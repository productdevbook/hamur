export {}

declare module "#server" {
  export function getPost(
    input: { id: string } | { slug: string },
  ): Promise<{ id: string; title: string; body: string }>
  export function pageTodos(input: {
    cursor?: string
    limit?: number
  }): Promise<{ items: Array<{ id: number; title: string }>; nextCursor: string | null }>
  export function getProduct(input: { id: string }): Promise<{ id: string; name: string; price: number }>
  export function getReviews(input: { id: string }): Promise<string[]>
  export function getSite(): Promise<{ title: string }>
}
