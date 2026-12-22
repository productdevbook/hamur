import { createRouteStub, renderComponent } from "hamur/test"
import { param, read } from "hamur/app"
import { expect, test } from "bun:test"
import { reads } from "../app/components/Profile.tsx"

test("a route stub renders its route with the reads of that route", async () => {
  const nobody = (_: { id: string }) => "Nobody"
  const stub = createRouteStub(
    [
      { path: "/users/:id", component: "app/components/Profile.tsx", reads },
      {
        path: "/guests/:id",
        component: "app/components/Profile.tsx",
        reads: { name: read(nobody, { id: param("id") }) },
      },
    ],
    { initialURL: "/users/7" },
  )
  expect((await renderComponent(stub)).html).toContain("User 7")
  expect((await renderComponent(stub, { route: "/guests/7" })).html).toContain("Nobody")
}, 60_000)
