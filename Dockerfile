FROM oven/bun:slim AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run build
RUN bun install --frozen-lockfile --production

FROM mongo:8
RUN apt-get update && apt-get install -y --no-install-recommends unzip curl && rm -rf /var/lib/apt/lists/*
COPY --from=build /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json start.sh ./

# Set at run time: WEBSITE_PASSWORD, WEBSITE_SECRET, MONGO_INITDB_ROOT_USERNAME, MONGO_INITDB_ROOT_PASSWORD
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4321 TZ=Asia/Jerusalem
EXPOSE 4321 27017
CMD ["bash", "./start.sh"]
