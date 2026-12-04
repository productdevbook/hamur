import { useAnnouncer } from "@hamur/adapter-react"
import { useState } from "react"

export default function Settings() {
  const { polite, assertive } = useAnnouncer()
  const [name, setName] = useState("")
  const save = async () => {
    const response = await fetch("/api/profile", {
      method: "POST",
      body: JSON.stringify({ name }),
      headers: { "content-type": "application/json" },
    })
    if (response.ok) polite("Profile saved")
    else assertive("Profile not saved")
  }
  return (
    <form onSubmit={(event) => (event.preventDefault(), void save())}>
      <label htmlFor="name">Name</label>
      <input id="name" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" />
      <button type="submit">Save</button>
    </form>
  )
}
