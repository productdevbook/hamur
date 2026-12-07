import page from "./index.html"

const server = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  development: { hmr: true, console: false },
  routes: { "/": page },
})

console.log(`READY ${server.url}`)
