export const meta = { head: { title: "SPA rule" } }

document.documentElement.dataset.spaRule = "loaded"

export default function Spa() {
  return (
    <main>
      <h1>SPA rule</h1>
    </main>
  )
}
