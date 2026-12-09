export default {
  framework: "qwik",
  preset: "bun",
  routeRules: {
    "/big-late": { stream: false },
    "/big-uncaught": { stream: false },
    "/big-go": { stream: false },
    "/never": { timeout: 1 },
  },
}
