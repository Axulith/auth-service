#!/bin/sh

set -eu

if [ ! -f ../contracts/auth/v1/auth.proto ]; then
  exit 0
fi

mkdir -p ./contracts/auth/v1 ./src/contracts/events/v1

cp ../contracts/auth/v1/auth.proto ./contracts/auth/v1/auth.proto

if [ -f ../contracts/events/v1/platform-event-envelope.ts ]; then
  cp ../contracts/events/v1/platform-event-envelope.ts ./src/contracts/events/v1/platform-event-envelope.ts
fi
