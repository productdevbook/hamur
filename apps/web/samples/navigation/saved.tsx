import { useAnnouncer } from "@hamur/adapter-react"

export function Save() {
  const { polite } = useAnnouncer()
  return (
    <button type="button" onClick={() => polite("Saved")}>
      Save
    </button>
  )
}
