import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router"
import Header from "../header.jsx"

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Benchmark app" },
    ],
  }),
  component: RootLayout,
})

function RootLayout() {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <div>
          <Header />
          <Outlet />
        </div>
        <Scripts />
      </body>
    </html>
  )
}
