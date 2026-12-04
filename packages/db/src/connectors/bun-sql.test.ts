import { expect, test } from "bun:test"
import openBunSql from "./bun-sql.ts"
import { connectorSuite } from "./suite.ts"

connectorSuite("bun-sql (sqlite://)", "sqlite", () =>
  openBunSql({ name: "default", dialect: "sqlite", url: "sqlite://:memory:" }),
)

const postgres = process.env.HAMUR_TEST_POSTGRES_URL
connectorSuite(
  "bun-sql (postgres)",
  "postgres",
  () => openBunSql({ name: "default", dialect: "postgres", url: postgres }),
  postgres ? {} : { skip: "HAMUR_TEST_POSTGRES_URL is not set" },
)

test("a url of another adapter than the dialect fails when the connection opens", async () => {
  await expect(openBunSql({ name: "default", dialect: "postgres", url: "sqlite://:memory:" })).rejects.toThrow(
    "db.connections.default is dialect postgres but its url is sqlite:; set db.connections.default.dialect",
  )
})
