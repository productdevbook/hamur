import { useState } from "preact/hooks"
import { Outlet } from "@hamur/adapter-preact"
import { QueryClient, QueryClientProvider } from "@tanstack/preact-query"

export default function App() {
  const [queryClient] = useState(() => new QueryClient())
  return (
    <QueryClientProvider client={queryClient}>
      <Outlet />
    </QueryClientProvider>
  )
}
