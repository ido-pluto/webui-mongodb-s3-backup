# Simple MONGO DB Backup Manager

> One docker image that contains `mongodb` (version 8) and webUI to manage your backups.

## Features
- Backup/Restore/Download your mongo db
- Schedule your backups
- S3 support

## Installation
```bash
docker build --pull -t mongo-backup-manager .

docker run -d -p 4321:4321 -p 27017:27017 \
  -v mongodb-data:/data/db -v backup-settings:/app/storage \
  -e WEBSITE_PASSWORD="..." -e WEBSITE_SECRET="$(openssl rand -hex 32)" \
  -e MONGO_INITDB_ROOT_USERNAME=root -e MONGO_INITDB_ROOT_PASSWORD="..." \
  mongo-backup-manager
```

Open the site at `http://localhost:4321` or behind an HTTPS proxy: the login cookie is not kept over plain HTTP on another address.

| Variable | |
|---|---|
| `WEBSITE_PASSWORD` | Required. The password of the site |
| `WEBSITE_SECRET` | Signs the login cookie. Without it everyone is logged out when the container restarts |
| `MONGO_INITDB_ROOT_USERNAME`, `MONGO_INITDB_ROOT_PASSWORD` | The database user, required and created only when `/data/db` is empty. Letters and digits are the easiest |
| `REPLICA_SET_HOST` | Optional. Replica set member host (e.g. `my-mongo-service:27017`). Maps it locally in `/etc/hosts` so MongoDB always recognizes itself, and uses it when initializing a fresh `/data/db` (defaults to `localhost:27017`) |
| `TZ` | The time zone of the backup hours, `Asia/Jerusalem` by default |

On an empty `/data/db` the container creates the user and starts the replica set `rs0`. From outside the container connect with `directConnection=true`.

## Backups
A backup is one `mongodb-backup-<date>.archive.gz` file, made by `mongodump --archive --gzip`. The `.zip` backups of older versions can still be restored.
The limit of backup files deletes only files that start with `mongodb-backup-`, and only after a scheduled backup was uploaded.

## Development
```bash
bun install
WEBSITE_PASSWORD=test bun run dev
bun run check
bun test
```
`mongodump`, `mongorestore` and `unzip` have to be installed.

## Screenshots
![Backups](./docs/backups.png)

![Settings](./docs/settings.png)
