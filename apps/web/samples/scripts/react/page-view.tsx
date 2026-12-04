import { useScriptEventPage, useScriptGoogleAnalytics } from "@hamur/scripts/react"

export default function Tracker() {
  const { proxy } = useScriptGoogleAnalytics({ id: "G-ABCDEF1234" })
  useScriptEventPage(({ title, path }) => proxy.gtag("event", "page_view", { page_title: title, page_path: path }))
  return null
}
