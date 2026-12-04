import { GA_ID } from "#hamur/env/public"

export function startAnalytics() {
  if (import.meta.env.SHOW_DEBUG) console.log(`analytics ${GA_ID} in ${import.meta.env.MODE}`)
  return GA_ID
}
