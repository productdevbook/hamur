curl "http://localhost:3000/api/todos?limit=2"
# {"items":[{"id":7,"title":"Buy milk","done":0,"created_at":"2026-12-03 09:12:44"},
#           {"id":6,"title":"Call Ada","done":1,"created_at":"2026-12-03 08:50:02"}],
#  "nextCursor":"WyIyMDI2LTEyLTAzIDA4OjUwOjAyIiw2XQ"}

curl "http://localhost:3000/api/todos?limit=2&cursor=WyIyMDI2LTEyLTAzIDA4OjUwOjAyIiw2XQ"
# {"items":[{"id":3,"title":"Pay rent","done":0,"created_at":"2026-12-02 18:30:00"}],"nextCursor":null}
