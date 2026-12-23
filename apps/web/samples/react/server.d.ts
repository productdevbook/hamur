export {}

declare module "#server" {
  export function pageTodos(input: {
    cursor?: string
    limit?: number
  }): Promise<{ items: Array<{ id: number; title: string }>; nextCursor: string | null }>
}
