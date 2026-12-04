import { useAnnouncer } from "@hamur/adapter-preact"

export default function K65Announce() {
  const announcer = useAnnouncer()
  return (
    <main>
      <h1>K65 announce</h1>
      <button type="button" onClick={() => announcer.assertive("Saved")}>
        K65 save
      </button>
    </main>
  )
}
