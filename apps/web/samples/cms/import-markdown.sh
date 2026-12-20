# Reads the folder and says what an import would do; no site is asked anything.
hamur cms import markdown ./content --dry-run

# Writes it to the site, the files of `blog/` to the collection `posts`.
hamur cms import markdown ./content --to https://a.example.com --token "$CMS_TOKEN" --map blog=posts
