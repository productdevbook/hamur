import { defineConfig } from "hamur"
import seo from "@hamur/seo"

export default defineConfig({
	framework: "html",
	extends: ["./layers/base", "./layers/theme"],
	modules: [seo],
	seo: {
		robots: false,
	},
	site: { url: "https://example.com" },
	build: { assetsInclude: ["glb"] },
	$production: { app: { scripts: false } },
	$development: { app: { baseURL: "/dev/" } },
	$env: { staging: { build: { assetsInclude: [] } } },
})
