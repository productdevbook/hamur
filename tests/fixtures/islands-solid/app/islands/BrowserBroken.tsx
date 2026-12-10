export default function BrowserBroken() {
  if (typeof window !== "undefined") throw new Error("Broken solid island")
  return <p id="broken">Solid broken</p>
}
