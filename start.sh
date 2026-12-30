#!/bin/bash
# Runs MongoDB and the website together; stops both cleanly when either exits.
set -euo pipefail

KEY_FILE=/etc/mongodb-keyfile
FRESH_DB=false
STOPPING=0
MONGO_PID=""
WEB_PID=""
WARMUP_PID=""

is_running() {
    [ -n "${1:-}" ] && kill -0 "$1" 2> /dev/null
}

sleep_interruptible() {
    sleep "$1" &
    wait $! || true
}

is_mongo_listening() {
    bun -e 'const s = await Bun.connect({ hostname: "127.0.0.1", port: 27017, socket: { data() {} } }); s.end();' 2> /dev/null
}

shutdown() {
    STOPPING=1
    for pid in "$WARMUP_PID" "$WEB_PID" "$MONGO_PID"; do
        if is_running "$pid"; then
            kill "$pid" 2> /dev/null || true
        fi
    done
    wait 2> /dev/null || true
}

prepare_environment() {
    : "${WEBSITE_PASSWORD:?is required}"

    if [ ! -f /data/db/WiredTiger ]; then
        FRESH_DB=true
        : "${MONGO_INITDB_ROOT_USERNAME:?is required when /data/db is empty}"
        : "${MONGO_INITDB_ROOT_PASSWORD:?is required when /data/db is empty}"
    fi

    head -c 756 /dev/urandom | base64 -w 0 > "$KEY_FILE"
    chmod 400 "$KEY_FILE"

    mkdir -p storage
    chown -R mongodb "$KEY_FILE" storage
}

# Astro loads the site, and the backup schedule with it, only on the first request.
warm_up_web() {
    for _ in {1..30}; do
        is_running "$WEB_PID" || return 0
        if bun -e 'await fetch(`http://localhost:${process.env.PORT}/login`)' 2> /dev/null; then
            return 0
        fi
        sleep 0.5
    done
    echo "The website does not answer"
}

# Start the website first so rolling deploys detect the new container and stop the old one.
start_web() {
    gosu mongodb bun ./dist/server/entry.mjs &
    WEB_PID=$!

    warm_up_web &
    WARMUP_PID=$!
}

wait_for_replica_dns() {
    [ -n "${REPLICA_SET_HOST:-}" ] || return 0

    local hostname="${REPLICA_SET_HOST%%:*}"
    for _ in {1..30}; do
        [ "$STOPPING" -eq 1 ] && exit 0
        if getent hosts "$hostname" > /dev/null 2>&1; then
            return 0
        fi
        sleep_interruptible 0.5
    done
    echo "Warning: could not resolve REPLICA_SET_HOST ($hostname) before starting MongoDB" >&2
}

spawn_mongo() {
    local mongo_args=(--quiet --replSet rs0 --bind_ip_all --auth --keyFile "$KEY_FILE")

    if [ "$FRESH_DB" = true ]; then
        # The mongo image entrypoint creates the root user when /data/db is empty.
        docker-entrypoint.sh mongod "${mongo_args[@]}" &
    else
        gosu mongodb mongod "${mongo_args[@]}" &
    fi
    MONGO_PID=$!
}

wait_for_mongo_ready() {
    for _ in {1..60}; do
        [ "$STOPPING" -eq 1 ] && return 1
        is_running "$MONGO_PID" || return 1
        is_mongo_listening && return 0
        sleep_interruptible 0.5
    done

    # Still running after 30s (e.g. slow WiredTiger recovery): keep it running.
    is_running "$MONGO_PID"
}

start_mongo() {
    if [ "$FRESH_DB" = false ]; then
        find /data/db \! -user mongodb -exec chown mongodb '{}' +
    fi

    for attempt in {1..60}; do
        [ "$STOPPING" -eq 1 ] && exit 0
        spawn_mongo

        if wait_for_mongo_ready; then
            return 0
        fi
        [ "$STOPPING" -eq 1 ] && exit 0

        set +e
        wait "$MONGO_PID"
        local exit_code=$?
        set -e
        MONGO_PID=""

        # Exit code 100 with a non-empty lock file means another mongod still holds /data/db.
        if [ "$exit_code" -eq 100 ] && [ -s /data/db/mongod.lock ]; then
            echo "Waiting for /data/db/mongod.lock to be released (attempt ${attempt}/60)..."
            sleep_interruptible 1
            continue
        fi

        echo "MongoDB exited unexpectedly with code $exit_code" >&2
        shutdown
        exit "$exit_code"
    done

    echo "Timed out waiting for /data/db/mongod.lock" >&2
    shutdown
    exit 1
}

init_replica_set() {
    [ "$FRESH_DB" = true ] || return 0

    local rs_host="${REPLICA_SET_HOST:-localhost:27017}"
    [[ "$rs_host" == *:* ]] || rs_host="${rs_host}:27017"

    local script='
        db.getSiblingDB("admin").auth(process.env.MONGO_INITDB_ROOT_USERNAME, process.env.MONGO_INITDB_ROOT_PASSWORD);
        try {
            rs.status();
        } catch (error) {
            if (error.codeName !== "NotYetInitialized") throw error;
            rs.initiate({ _id: "rs0", members: [{ _id: 0, host: process.env.RS_HOST }] });
        }
    '

    local output=""
    for _ in {1..30}; do
        [ "$STOPPING" -eq 1 ] && exit 0
        if ! is_running "$MONGO_PID"; then
            echo "MongoDB stopped before replica set initialization finished" >&2
            return 0
        fi
        if output=$(RS_HOST="$rs_host" mongosh --quiet --eval "$script" 2>&1); then
            echo "The replica set is ready"
            return 0
        fi
        sleep_interruptible 1
    done

    echo "${output:-Failed to initialize the replica set}" >&2
}

trap 'shutdown; exit 0' TERM INT

prepare_environment
start_web
wait_for_replica_dns
start_mongo
init_replica_set

set +e
wait -n "$MONGO_PID" "$WEB_PID"
STATUS=$?
set -e

shutdown
exit "$STATUS"
