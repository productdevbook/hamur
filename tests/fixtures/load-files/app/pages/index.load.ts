import type { Load } from "hamur/app"

export const load: Load = async ({ parent }) => {
  const { user, runs, side } = await parent<{ user: string; runs: number; side: string }>()
  return { line: `${user} ${runs} ${side}` }
}
