FROM oven/bun:1.4 AS build
WORKDIR /app
COPY package.json bun.lock* ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run hamur build --preset node

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
COPY --from=build --chown=node:node /app/.output ./.output
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD ["node","-e","const t=process.env.HAMUR_SSL_KEY&&process.env.HAMUR_SSL_CERT;if(t)process.env.NODE_TLS_REJECT_UNAUTHORIZED='0';fetch((t?'https':'http')+'://127.0.0.1:'+(process.env.PORT||3000)+'/_hamur/health').then(r=>process.exit(r.status<400?0:1),()=>process.exit(1))"]
CMD ["node", ".output/server/index.mjs"]
