#!/bin/sh
# Records the suggested cards that have no audio yet, using SPEECHIFY_API_KEY from backend/.env.
# Needs ffmpeg. It is safe to stop and run again. To make only a few: ./make-audio.sh 10
set -e
cd "$(dirname "$0")"
./mvnw -q package -DskipTests
# Runs from a copy, so building the project meanwhile doesn't break it.
jar="$(mktemp -d)/make-audio.jar"
cp target/backend-*.jar "$jar"
exec caffeinate -i java -jar "$jar" --app.make-audio=true --app.make-audio.limit="${1:-100000}" \
    --server.port=0 --server.address=127.0.0.1 --spring.main.banner-mode=off --logging.level.root=ERROR
