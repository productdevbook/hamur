import { Outlet } from "@hamur/adapter-solid"
import { QueryClient, QueryClientProvider } from "@tanstack/solid-query"

export default function App() {
  const queryClient = new QueryClient()
  return (
    <QueryClientProvider client={queryClient}>
      <Outlet />
    </QueryClientProvider>
  )
}
