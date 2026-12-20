export const meta = { head: { title: "SPA folder" } }

document.documentElement.dataset.spaFolder = "loaded"

export default function Spa() {
  return (
    <main>
      <h1>SPA folder</h1>
    </main>
  )
}
