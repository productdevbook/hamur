const routes: Record<string, () => Promise<Array<{ default: unknown }>>> = {
  "/a": () => Promise.all([import("./layouts/shell.tsx"), import("./layouts/docs.tsx"), import("./pages/a.tsx")]),
  "/b": () => Promise.all([import("./layouts/shell.tsx"), import("./layouts/blog.tsx"), import("./pages/b.tsx")]),
}

/** What the adapter's `update(ctx)` does: the route's modules, then one `hamur-update` event that resolves when `done` is called. */
export async function update(path: string): Promise<unknown> {
  const tree = (await routes[path]!()).map((module) => module.default)
  return new Promise((done) =>
    document.dispatchEvent(new CustomEvent("hamur-update", { detail: { ctx: { tree, path }, done } })),
  )
}
