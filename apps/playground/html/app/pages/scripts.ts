import { useScript } from "@hamur/scripts/html"

export default function Scripts(): string {
  const script = useScript("/hello.js")
  if (typeof document !== "undefined") {
    script.status.subscribe((status) => {
      const output = document.querySelector("[data-script-status]")
      if (output) output.textContent = status
    })
  }
  return `<main>
  <h1>Scripts</h1>
  <p>Script status: <span data-script-status>${script.status.get()}</span></p>
</main>`
}
