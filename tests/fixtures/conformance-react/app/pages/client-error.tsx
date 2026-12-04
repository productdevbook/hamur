export default function ClientError() {
  if (typeof window !== "undefined") throw new Error("client kaboom")
  return (
    <main>
      <h1>Client error</h1>
    </main>
  )
}
