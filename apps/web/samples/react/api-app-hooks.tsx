import { useApp, useRuntimeConfig } from "@hamur/adapter-react"

export default function Footer() {
  const app = useApp()
  const config = useRuntimeConfig()
  return (
    <footer>
      {String(config.public.apiBase)} {String(config.public.title)} {Object.keys(app.state.dump()).length}
    </footer>
  )
}
