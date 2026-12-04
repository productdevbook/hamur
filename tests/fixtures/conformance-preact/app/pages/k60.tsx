import { Link, onBeforeRouteLeave } from "@hamur/adapter-preact"

export default function K60() {
  onBeforeRouteLeave(() => {
    const note = document.querySelector("[data-k60-calls]")
    if (note) note.textContent = `Guard calls: ${Number(note.textContent?.replace(/\D/g, "")) + 1}`
    return false
  })
  return (
    <main>
      <h1>K60</h1>
      <p data-k60-calls>Guard calls: 0</p>
      <form>
        <textarea name="k60-note" />
      </form>
      <p>
        <Link to="/about">K60 leave</Link>
      </p>
    </main>
  )
}
