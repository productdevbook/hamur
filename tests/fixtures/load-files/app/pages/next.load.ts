import type { Load } from "hamur/app"

export const load: Load = async ({ parent }) => {
  const { runs } = await parent<{ runs: number }>()
  return { line: `next ${runs}` }
}
