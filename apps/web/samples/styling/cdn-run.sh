# move the files to another origin without a rebuild
HAMUR_APP_CDN_URL=https://assets.example.net/ bun .output/server/index.mjs

# serve the app under a sub-path chosen at start (experimental.runtimeBaseURL)
HAMUR_APP_BASE_URL=/docs/ bun .output/server/index.mjs
