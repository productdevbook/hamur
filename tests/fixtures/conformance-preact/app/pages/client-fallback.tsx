import { ClientFallback } from "@hamur/adapter-preact"

function ServerThrower() {
  if (typeof window === "undefined") throw new Error("SSR_ONLY_C611")
  return <p>client-content</p>
}

export default function ClientFallbackPage() {
  return (
    <main>
      <h1>Client fallback</h1>
      <ClientFallback fallback={<p>ssr-fallback</p>}>
        <ServerThrower />
      </ClientFallback>
    </main>
  )
}
