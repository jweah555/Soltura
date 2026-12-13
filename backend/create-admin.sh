#!/bin/sh
# Creates an admin account in the database that backend/.env points to.
set -e
cd "$(dirname "$0")"
echo "Getting ready…"
./mvnw -q package -DskipTests
java -jar target/backend-*.jar --app.create-admin=true --server.port=0 --server.address=127.0.0.1 \
    --spring.main.banner-mode=off --logging.level.root=ERROR
