hamur routes --format json | jq '.result.pages | length'
hamur info --format json | jq -r '.result.preset'
HAMUR_FORMAT=jsonl hamur build | jq -c 'select(.type == "diagnostic")'
AI_AGENT=0 hamur build
