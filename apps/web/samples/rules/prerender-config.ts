import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  prerender: {
    routes: ({ staticPaths }) => staticPaths.filter((path) => !path.startsWith("/internal")),
    onMissingId: "fail",
    onUnseenRoutes: "warn",
    errorPages: [404, 500],
    sharedData: true,
  },
}))
