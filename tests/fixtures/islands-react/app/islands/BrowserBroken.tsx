export default function BrowserBroken() {
  if (typeof window !== "undefined") throw new Error("Broken react island")
  return <p id="broken">React broken</p>
}
