import "../styles/main.css"
import "../styles/plain.css"

export default function Page() {
  return (
    <main>
      <h1 className="text-brand font-bold">Tailwind</h1>
      <h2>Plain</h2>
      <p className="pin">Pinned</p>
      <p id="probe">Probe</p>
    </main>
  )
}
