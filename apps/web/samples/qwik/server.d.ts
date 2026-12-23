export {}

declare module "#server" {
  export function getPost(input: { slug: string }): Promise<{ title: string; loadedAt: string }>
  export function getProduct(input: { id: string }): Promise<{ id: string; name: string; price: number }>
  export function getReviews(input: { id: string }): Promise<string[]>
  export function getGreeting(): Promise<{ text: string }>
}
