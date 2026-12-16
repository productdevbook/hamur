import db from "@hamur/db"

export default {
  framework: "html",
  preset: "vercel",
  buildDir: "generated",
  use: [
    db({
      connections: {
        analytics: { connector: "bun-sql", url: "postgres://localhost/analytics", dialect: "postgres" },
        shop: { connector: "bun-sql", url: "mysql://localhost/shop", dialect: "mysql" },
      },
    }),
  ],
}
