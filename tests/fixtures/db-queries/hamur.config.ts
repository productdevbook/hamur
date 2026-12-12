import db from "@hamur/db"

export default {
  framework: "html",
  modules: [db],
  db: {
    connections: {
      default: { connector: "bun-sqlite", path: ".data/queries.sqlite" },
      analytics: { connector: "bun-sql", url: "postgres://localhost/analytics", dialect: "postgres" },
    },
  },
}
