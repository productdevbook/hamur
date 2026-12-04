import { redirect } from "hamur/app"
import type { Load } from "hamur/app"
import { getViewer } from "../../server/index.ts"

export const load = (async () => {
  const { user } = await getViewer()
  if (!user) return redirect("/login")
  return { user }
}) satisfies Load
