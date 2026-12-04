import { useRuntimeConfig } from "@hamur/adapter-react"

export default function Runtime() {
  const config = useRuntimeConfig()
  return (
    <main>
      <h1>Runtime</h1>
      <p>{`API base: ${config.public.apiBase}`}</p>
      <p>{`Base URL: ${config.app.baseURL}`}</p>
    </main>
  )
}
