export default function Home() {
  return (
    <main>
      <h1>Render modes (preact)</h1>
      <ul>
        <li>
          <a href="/streamed">Streamed SSR, with a deferred value</a>
        </li>
        <li>
          <a href="/spa">SPA</a>
        </li>
        <li>
          <a href="/data-only">data-only</a>
        </li>
        <li>
          <a href="/script-free">Script-free</a>
        </li>
        <li>
          <a href="/prerendered">Prerendered</a>
        </li>
        <li>
          <a href="/cached">Cached with swr</a>
        </li>
        <li>
          <a href="/island">Island page</a>
        </li>
        <li>
          <a href="/server-only">Server-only page</a>
        </li>
        <li>
          <a href="/server-island">Server island</a>
        </li>
      </ul>
    </main>
  )
}
