hamur build --config hamur.staging.config.ts
hamur build --set app.baseURL=/docs/ --set outputDir=out
hamur dev --set 'devServer.warmup[]=/' --set 'devServer.warmup[]=/pricing'
hamur dev --log-level warn
