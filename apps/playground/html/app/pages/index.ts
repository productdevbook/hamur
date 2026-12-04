import { Link, useRoute } from "@hamur/adapter-html"

export default function Home(): string {
  const route = useRoute()
  return `<main>
  <h1>Hamur HTML</h1>
  <p>Route: ${route.path}</p>
  <h2>Pages</h2>
  <nav>${Link({ to: "/about", children: "About" })} ${Link({ to: "/blog/hello", children: "Blog post" })} ${Link({ to: "/head", children: "Head" })} ${Link({ to: "/async", children: "Async" })} ${Link({ to: "/state", children: "State" })} ${Link({ to: "/meta", children: "Meta" })} ${Link({ to: "/parent", children: "Parent" })} ${Link({ to: "/parent/child", children: "Parent child" })} ${Link({ to: "/typed", children: "Typed routes" })} ${Link({ to: "/rules", children: "Route rules" })}</nav>
  <h2>Errors and loading</h2>
  <nav>${Link({ to: "/errors", children: "Errors" })} ${Link({ to: "/boundary", children: "Boundary" })} ${Link({ to: "/broken", children: "Broken page" })} ${Link({ to: "/slow", children: "Slow page" })}</nav>
  <h2>Data and forms</h2>
  <nav>${Link({ to: "/forms", children: "Forms" })} ${Link({ to: "/functions", children: "Functions" })} ${Link({ to: "/database", children: "Database" })}</nav>
  <h2>Rendering modes</h2>
  <nav>${Link({ to: "/modes/streamed", children: "Streamed" })} ${Link({ to: "/modes/spa", children: "SPA" })} ${Link({ to: "/modes/data-only", children: "Data only" })} ${Link({ to: "/modes/script-free", children: "Script free" })} ${Link({ to: "/modes/prerendered", children: "Prerendered" })} ${Link({ to: "/modes/cached", children: "Cached" })} ${Link({ to: "/modes/island", children: "Island" })} ${Link({ to: "/modes/server-only", children: "Server only" })} ${Link({ to: "/modes/server-island", children: "Server island" })}</nav>
  <h2>Modules</h2>
  <nav>${Link({ to: "/icons", children: "Icons" })} ${Link({ to: "/image", children: "Image" })} ${Link({ to: "/fonts", children: "Fonts" })} ${Link({ to: "/styles", children: "Styles" })} ${Link({ to: "/seo", children: "SEO" })} ${Link({ to: "/og-image", children: "OG image" })} ${Link({ to: "/scripts", children: "Scripts" })} ${Link({ to: "/docs", children: "Content" })} ${Link({ to: "/i18n", children: "Internationalization" })}</nav>
  <p>The devtools toolbar is on in dev: press Alt+Shift+D to open its panel.</p>
</main>`
}
