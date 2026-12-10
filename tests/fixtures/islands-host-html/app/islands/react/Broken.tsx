export default function Broken() {
  if (typeof window !== "undefined") throw new Error("Broken react island")
  return <p id="react-broken">React broken</p>
}
