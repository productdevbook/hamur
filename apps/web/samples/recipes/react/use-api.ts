import { createUseFetch } from "@hamur/adapter-react"

export const useApi = createUseFetch({ baseURL: "/api", headers: { "x-client": "web" }, lazy: true })
