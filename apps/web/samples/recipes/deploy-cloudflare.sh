bunx wrangler d1 create my-app
hamur build --preset cloudflare
bunx wrangler secret put HAMUR_KEY --config .output/wrangler.json
bunx wrangler d1 migrations apply my-app --remote --config .output/wrangler.json
hamur deploy --prebuilt
