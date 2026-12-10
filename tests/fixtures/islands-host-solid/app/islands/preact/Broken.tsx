export default function Broken() {
  if (typeof window !== "undefined") throw new Error("Broken preact island")
  return <p id="preact-broken">Preact broken</p>
}
