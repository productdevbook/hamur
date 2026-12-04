import type { Load, LoadHead } from "hamur/app"

interface Post {
  title: string
  summary: string
  slug: string
}

async function getPost(slug: string): Promise<Post> {
  return { title: "Hello", summary: "First post", slug }
}

export const load = (async ({ params }) => ({ post: await getPost(params.slug as string) })) satisfies Load

export const head = (({ data }) => ({
  title: data.post.title,
  seo: { description: data.post.summary, ogType: "article" },
  jsonLd: {
    "@type": "BlogPosting",
    "@id": `https://example.com/blog/${data.post.slug}#article`,
    headline: data.post.title,
  },
})) satisfies LoadHead<typeof load>
