import type { ErrorPageProps } from "hamur/app"

export default function ErrorPage({ error }: { error: ErrorPageProps }) {
  return <h1 id="layer-error">{"error " + error.status + " from the base layer"}</h1>
}
