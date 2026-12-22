import type { ErrorPageProps } from "hamur/app"

export default function ErrorPage(props: { error: ErrorPageProps }) {
  return (
    <main>
      <h1>Error page</h1>
      <p>{props.error.status}</p>
    </main>
  )
}
