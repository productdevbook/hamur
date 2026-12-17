import { useRouter } from "@hamur/adapter-react"
import type { AppPath } from "hamur/app"

export const menu = [
  { to: "/", label: "Home" },
  { to: "/blog/hello", label: "A post" },
  { to: "/search?page=2", label: "Search" },
] satisfies readonly { to: AppPath; label: string }[]

export function useGoto() {
  const router = useRouter()
  return {
    toPost: (slug: string) => router.navigate(`/blog/${slug}`),
    toRoute: (slug: string) => router.navigate({ name: "blog-slug", params: { slug } }),
    toPage: (page: number) => router.navigate({ name: "search", query: { page } }),
    toExternal: () => router.navigate("https://example.com", { external: true }),
  }
}
