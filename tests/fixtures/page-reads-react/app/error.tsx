import type { ErrorPageProps } from "hamur/app"

export default function ErrorPage({ error }: { error: ErrorPageProps }) {
  return (
    <main>
      <h1>Error page</h1>
      <p>{error.status}</p>
    </main>
  )
}
