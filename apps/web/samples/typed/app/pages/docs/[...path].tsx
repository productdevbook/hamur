import type { Route } from "./+types/[...path]"

export const segments = (params: Route.Params): number => params.path.length

export default function Docs() {
  return <h1>Docs</h1>
}
