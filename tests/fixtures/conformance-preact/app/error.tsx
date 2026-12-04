import { useRoute } from "@hamur/adapter-preact"
import type { ErrorPageProps } from "hamur/app"

export default function ErrorPage({ error }: { error: ErrorPageProps }) {
  const route = useRoute()
  return (
    <main>
      <h1>Conformance error page</h1>
      <p>{`${error.status} ${error.message}`}</p>
      <p>{`Route status: ${route.status} mode: ${route.renderMode} error: ${route.error?.status ?? "none"}`}</p>
    </main>
  )
}
