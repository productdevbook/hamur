FROM oven/bun:1.4 AS build
WORKDIR /app
COPY package.json bun.lock* ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run hamur build --preset bun

FROM oven/bun:1.4-slim
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
COPY --from=build --chown=bun:bun /app/.output ./.output
USER bun
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD ["bun","-e","const t=process.env.HAMUR_SSL_KEY&&process.env.HAMUR_SSL_CERT;fetch((t?'https':'http')+'://127.0.0.1:'+(process.env.PORT||3000)+'/_hamur/health',{tls:{rejectUnauthorized:false}}).then(r=>process.exit(r.status<400?0:1),()=>process.exit(1))"]
CMD ["bun", ".output/server/index.mjs"]
