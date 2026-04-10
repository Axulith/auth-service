#!/bin/sh

set -eu

PROTO_ROOT="./contracts"
PROTO_FILE="auth/v1/auth.proto"

if ! command -v protoc >/dev/null 2>&1; then
  echo "protoc is required to validate protobuf contracts." >&2
  exit 1
fi

protoc \
  -I "$PROTO_ROOT" \
  --descriptor_set_out=/tmp/auth-service-auth-v1.pb \
  "$PROTO_FILE"

echo "Proto contract is valid: $PROTO_ROOT/$PROTO_FILE"
