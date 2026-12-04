docker run --rm --name otelcol -p 4318:4318 \
  -v "$PWD/otel-collector.yaml:/etc/otelcol/config.yaml:ro" \
  otel/opentelemetry-collector:0.115.1 --config /etc/otelcol/config.yaml

# in another terminal, from the app
hamur build
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318 HAMUR_TRACING=1 bun .output/server/index.mjs
