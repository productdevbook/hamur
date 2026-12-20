import { afterAll, beforeAll, expect } from "bun:test"
import { Database } from "bun:sqlite"
import { mkdtempSync } from "node:fs"
import { rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { adminBuilt } from "../utils/cms-admin.ts"
import { adminTest, click, NOTICE, open, serveCms, shows, type } from "./cms-page.ts"
import { browserDescribe, SERVER_TIMEOUT } from "./runner.ts"

const dir = mkdtempSync(join(tmpdir(), "hamur-site-databases-"))
const sites = join(dir, "sites")

browserDescribe("a site with a database of its own", () => {
  beforeAll(adminBuilt, SERVER_TIMEOUT)
  afterAll(() => rm(dir, { recursive: true, force: true }))
  const target = serveCms("cms-site-databases", {
    url: "http://127.0.0.1",
    hosts: [".sites.example.com"],
    cms: JSON.stringify({ tenancy: { baseDomain: "sites.example.com", isolation: "database", dataDir: sites } }),
  })

  adminTest(
    "a signup whose database cannot be made says so on the page, and the next one makes the site",
    target,
    "new",
    async (page) => {
      await Bun.write(sites, "a file where the folder of the databases belongs")
      await open(page, "/admin/signup", "[name=slug]")
      await click(page, 'document.querySelector("[name=name]")')
      await type(page, "Shop")
      await click(page, 'document.querySelector("[name=slug]")')
      await type(page, "shop")
      await click(page, 'document.querySelector("button[type=submit]")')
      await shows(
        page,
        NOTICE,
        'shop.sites.example.com is yours, but the site is not ready yet. Press "Create site" again in a few minutes.',
      )

      await rm(sites)
      // The button would leave for the site's own host, which no DNS knows here.
      const made = await page.evaluate<[number, { tenant: string }]>(
        'fetch("/admin/api/signup", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Shop", slug: "shop" }) }).then(async (answer) => [answer.status, await answer.json()])',
      )
      expect([made[0], made[1].tenant]).toEqual([201, "shop"])
      const own = new Database(join(sites, "shop.sqlite"), { readonly: true })
      expect(own.query("select tenant_id, path, status from cms_entries").all()).toEqual([
        { tenant_id: "shop", path: "/", status: "published" },
      ])
      own.close()
      const home = await fetch(target.origin(), { headers: { host: "shop.sites.example.com" } })
      expect([home.status, await home.text()]).toEqual([200, expect.stringContaining("<h1>Site</h1>")])
    },
    503,
  )
})
