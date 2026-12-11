/** The repository's star count, or null when GitHub does not answer (offline build, rate limit). */
export async function starsOf(repoUrl: string): Promise<number | null> {
  try {
    const api = repoUrl.replace('https://github.com/', 'https://api.github.com/repos/')
    const res = await fetch(api, { headers: { accept: 'application/vnd.github+json' } })
    if (!res.ok) return null
    const { stargazers_count: count } = (await res.json()) as { stargazers_count?: number }
    return typeof count === 'number' ? count : null
  } catch {
    return null
  }
}
