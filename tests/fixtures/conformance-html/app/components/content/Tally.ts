import "./tally.css"

export default function Tally({ label }: { label: string }): string {
  return `<button class="tally">${label} 0</button>`
}
