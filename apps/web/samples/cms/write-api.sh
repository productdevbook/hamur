curl -X POST https://a.example.com/api/_cms/posts \
  -H "Authorization: Bearer $CMS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "id": "hello", "path": "/hello", "data": { "title": "Hello" } }'
# 201 {"id":"hello","version":1}

curl -X POST https://a.example.com/api/_cms/posts/hello/publish \
  -H "Authorization: Bearer $CMS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "version": 1 }'
# 200 {"version":2,"status":"published"}

curl -X POST https://a.example.com/api/_cms/posts/hello/schedule \
  -H "Authorization: Bearer $CMS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "version": 2, "until": "2030-03-29T09:00:00+03:00" }'
# 200 {"version":3,"status":"published"}

curl "https://a.example.com/api/_cms/posts/hello?drafts=1" -H "Authorization: Bearer $CMS_TOKEN"
# 200 {"entry":{"id":"hello","path":"/hello","locale":"","title":"Hello"},"status":"published","version":3}
