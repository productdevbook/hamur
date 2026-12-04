import { defineCachedFunction } from "hamur/server"

export const getStars = defineCachedFunction(
  async (repo: string) => {
    const response = await fetch(`https://api.github.com/repos/${repo}`)
    const data = (await response.json()) as { stargazers_count: number }
    return data.stargazers_count
  },
  { maxAge: 300, getKey: (repo) => repo },
)
