hamur cms export --site https://a.example.com --token "$EXPORT_TOKEN" --to a.tar.gz
hamur cms import archive a.tar.gz --to https://b.example.com --token "$CMS_TOKEN"
