export default function Broken() {
  if (typeof window !== "undefined") throw new Error("Broken solid island")
  return <p id="solid-broken">Solid broken</p>
}
