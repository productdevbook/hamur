import { useAppUpdate } from "@hamur/adapter-react"
import { usePwa } from "@hamur/pwa/react"
import { reloadApp } from "hamur/app"

export default function UpdatePrompt() {
  const { needRefresh, offlineReady, installable, update, install } = usePwa()
  const { available } = useAppUpdate()

  if (needRefresh) {
    return (
      <p role="status">
        A new version is ready. <button onClick={() => void update()}>Update</button>
      </p>
    )
  }
  if (available) {
    return (
      <p role="status">
        The app changed on the server.{" "}
        <button onClick={() => reloadApp({ force: true, persistState: true })}>Reload</button>
      </p>
    )
  }
  if (installable) return <button onClick={() => void install()}>Install the app</button>
  return offlineReady ? <p role="status">Ready to work offline.</p> : null
}
