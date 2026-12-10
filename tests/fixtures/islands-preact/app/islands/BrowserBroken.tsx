export default function BrowserBroken() {
  if (typeof window !== "undefined") throw new Error("Broken preact island")
  return <p id="broken">Preact broken</p>
}
