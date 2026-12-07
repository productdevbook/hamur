/** Gives each `h3` a `background-color`, as a highlighter or a table alignment gives an element a multi-word style property. */
function paintH3() {
  const visit = (node: { type: string; tagName?: string; properties?: Record<string, unknown>; children?: unknown[] }) => {
    if (node.type === "element" && node.tagName === "h3") node.properties = { ...node.properties, style: "background-color: #fff" }
    for (const child of node.children ?? []) visit(child as typeof node)
  }
  return visit
}


export default {
  markdown: { rehypePlugins: [paintH3] },
  framework: "preact",
  experimental: { islands: true },
  app: { head: { titleTemplate: "%s · Conformance" } },
  runtimeConfig: { public: { site: "Conformance", theme: "dark" } },
  routeRules: {
    "/legal": { scripts: false },
    "/stream-off": { stream: false },
    "/server-island": { prerender: false },
  },
}
