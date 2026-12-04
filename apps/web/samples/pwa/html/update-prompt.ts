import { useAppUpdate } from "@hamur/adapter-html"
import { usePwa } from "@hamur/pwa/html"

export default function UpdatePrompt(): string {
  const { needRefresh, installable } = usePwa()
  const { available } = useAppUpdate()

  if (needRefresh) return `<p role="status">A new version is ready. <button data-pwa="update">Update</button></p>`
  if (available) return `<p role="status">The app changed on the server. The next link you click loads it.</p>`
  return installable ? `<button data-pwa="install">Install the app</button>` : ""
}
