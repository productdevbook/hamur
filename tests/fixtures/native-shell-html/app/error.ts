import type { ErrorPageProps } from "hamur/app"

export default function ErrorPage({ error }: { error: ErrorPageProps }): string {
  return `<h1>Error ${error.status}</h1>`
}
