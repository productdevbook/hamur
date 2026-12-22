import { loadIndex } from "#server"
import { read } from "hamur/app"

export const reads = { index: read(loadIndex) }

document.documentElement.dataset.home = "loaded"

export default function Home() {
  return <h1>SPA home</h1>
}
