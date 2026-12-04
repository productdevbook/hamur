import { useState } from "react"
import { Outlet } from "@hamur/adapter-react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { SWRConfig } from "swr"

export default function App() {
  const [queryClient] = useState(() => new QueryClient())
  return (
    <QueryClientProvider client={queryClient}>
      <SWRConfig value={{ provider: () => new Map() }}>
        <Outlet />
      </SWRConfig>
    </QueryClientProvider>
  )
}
