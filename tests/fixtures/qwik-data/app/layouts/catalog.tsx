import { $, component$ } from "@qwik.dev/core"
import { Outlet, useAsyncData } from "@hamur/adapter-qwik"

export default component$(() => {
  const menu = useAsyncData(
    "catalog-menu",
    $(async () => {
      await new Promise((done) => setTimeout(done, 50))
      return ["Books", "Records"]
    }),
  )
  return (
    <div data-layout="catalog">
      <p id="catalog-menu">Menu: {menu.data?.join(", ")}</p>
      <Outlet />
    </div>
  )
})
