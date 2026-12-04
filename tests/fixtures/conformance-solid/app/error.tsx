import { useRoute } from "@hamur/adapter-solid"
import type { ErrorPageProps } from "hamur/app"

export default function ErrorPage(props: { error: ErrorPageProps }) {
  const route = useRoute()
  return (
    <main>
      <h1>Conformance error page</h1>
      <p>
        {props.error.status} {props.error.message}
      </p>
      <p>{`Route status: ${route().status} mode: ${route().renderMode} error: ${route().error?.status ?? "none"}`}</p>
    </main>
  )
}
