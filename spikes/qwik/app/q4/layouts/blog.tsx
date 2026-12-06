import { component$ } from "@qwik.dev/core"
import { Outlet } from "../outlet.tsx"

export default component$(() => (
  <article data-layout="blog">
    <h1>Blog</h1>
    <Outlet level={2} />
  </article>
))
