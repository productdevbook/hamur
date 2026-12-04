import { useTools } from "hamur/app"

export async function listTools(): Promise<string[]> {
  const tools = await useTools().list()
  return tools.map((tool) => `${tool.name}: ${tool.description}`)
}

export const runSearch = (query: string): Promise<unknown> => useTools().execute("search-posts", { query })
