import { useState } from "react"

export default function Search() {
  const [likes, setLikes] = useState(0)
  const [asked, setAsked] = useState("")
  return (
    <main>
      <button type="button" onClick={() => setLikes(likes + 1)}>
        {likes} likes
      </button>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          setAsked(String(new FormData(event.currentTarget).get("q")))
        }}
      >
        <input name="q" aria-label="Search" />
        <button>Search</button>
      </form>
      <output>{asked}</output>
    </main>
  )
}
