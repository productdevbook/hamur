import type { ErrorPageProps } from "hamur/app"

export default function ErrorPage({ error }: { error: ErrorPageProps }): string {
  return "<main><h1>App error page</h1><p>" + error.status + " " + error.message + "</p></main>"
}
