#!/bin/sh
# Records the suggested cards and example sentences that have no audio yet, using SPEECHIFY_API_KEY from backend/.env.
# Needs lame. It is safe to stop and run again. To make only a few: ./make-audio.sh 10
set -e
cd "$(dirname "$0")"
./mvnw -q package -DskipTests
# Runs from a copy, so building the project meanwhile doesn't break it.
jar="$(mktemp -d)/make-audio.jar"
cp target/backend-*.jar "$jar"
attempt=1
while true; do
    status=0
    caffeinate -is java -jar "$jar" --app.make-audio=true --app.make-audio.limit="${1:-100000}" \
        --server.port=0 --server.address=127.0.0.1 --spring.main.banner-mode=off --logging.level.root=OFF || status=$?
    # Only a lost connection is worth another try.
    if [ "$status" -ne 1 ] || [ "$attempt" -ge 60 ]; then
        exit "$status"
    fi
    attempt=$((attempt + 1))
    echo "Lost the connection. Trying again in 30 seconds."
    sleep 30
done
