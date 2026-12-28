#!/bin/bash
# Runs MongoDB and the website together; the container stops when one of them stops.
set -euo pipefail

: "${WEBSITE_PASSWORD:?is required}"
: "${MONGO_INITDB_ROOT_USERNAME:?is required}"
: "${MONGO_INITDB_ROOT_PASSWORD:?is required}"

KEY_FILE=/etc/mongodb-keyfile
head -c 756 /dev/urandom | base64 -w 0 > "$KEY_FILE"
chmod 400 "$KEY_FILE"

mkdir -p storage
chown -R mongodb "$KEY_FILE" storage

trap 'kill $(jobs -p) 2> /dev/null; wait' TERM INT

# The entrypoint of the mongo image creates the root user when /data/db is empty.
docker-entrypoint.sh mongod --quiet --replSet rs0 --bind_ip_all --auth --keyFile "$KEY_FILE" &
gosu mongodb bun ./dist/server/entry.mjs &

INIT_REPLICA_SET='
    db.getSiblingDB("admin").auth(process.env.MONGO_INITDB_ROOT_USERNAME, process.env.MONGO_INITDB_ROOT_PASSWORD);
    try {
        rs.status();
    } catch (error) {
        if (error.codeName !== "NotYetInitialized") throw error;
        rs.initiate({ _id: "rs0", members: [{ _id: 0, host: "localhost:27017" }] });
    }
'

for _ in {1..30}; do
    sleep 2
    if output=$(mongosh --quiet --eval "$INIT_REPLICA_SET" 2>&1); then
        output=""
        break
    fi
done
echo "${output:-The replica set is ready}"

# Astro loads the site, and the backup schedule with it, only on the first request.
bun -e 'await fetch(`http://localhost:${process.env.PORT}/login`)' || echo "The website does not answer"

wait -n
