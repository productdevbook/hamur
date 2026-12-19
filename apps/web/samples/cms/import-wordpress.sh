# Reads the file and says what an import would do; no site is asked anything.
hamur cms import wxr lake-notes.xml --dry-run

# Writes it to the site, the posts to the collection `articles` below `/blog`.
hamur cms import wxr lake-notes.xml --to https://a.example.com --token "$CMS_TOKEN" \
  --map post=articles --path articles=/blog
