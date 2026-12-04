import { redirect } from "hamur/app"
import type { Entries, Load } from "hamur/app"
import { getPost, listSlugs } from "../../../server/index.ts"

export const entries = (async () => (await listSlugs()).map((slug) => ({ slug }))) satisfies Entries

export const load = (async ({ params }) => {
  if (params.slug === "old") return redirect("/blog/hello", 301)
  return { post: await getPost({ slug: params.slug as string }) }
}) satisfies Load
