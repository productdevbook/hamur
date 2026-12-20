export const meta = { ssr: false, head: { title: "SPA" } }

document.documentElement.dataset.spa = "loaded"

export default function Spa() {
  return (
    <main>
      <h1>SPA</h1>
    </main>
  )
}
