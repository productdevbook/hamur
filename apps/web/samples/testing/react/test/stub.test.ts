import { createRouteStub, renderComponent } from "hamur/test"
import { expect, test } from "bun:test"

test("a route stub renders its route with the loader of that route", async () => {
  const stub = createRouteStub(
    [
      { path: "/", component: "app/components/Profile.tsx", load: () => ({ name: "Nobody" }) },
      {
        path: "/users/:id",
        component: "app/components/Profile.tsx",
        load: ({ params }) => ({ name: `User ${params.id}` }),
      },
    ],
    { initialURL: "/users/7" },
  )
  const { html } = await renderComponent(stub)
  expect(html).toContain("User 7")
}, 60_000)
