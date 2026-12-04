curl -X POST https://example.com/_hamur/tasks/reports:clean \
  -H "authorization: Bearer $TASKS_TOKEN" \
  -H "content-type: application/json" \
  -d '{"payload":{"days":30}}'
