#!/bin/sh

set -eu

mkdir -p ./src/grpc/generated

if ! command -v protoc >/dev/null 2>&1; then
  echo "protoc is required to generate TypeScript from protobuf contracts." >&2
  exit 1
fi

protoc \
  --plugin="protoc-gen-ts_proto=./node_modules/.bin/protoc-gen-ts_proto" \
  --ts_proto_out="./src/grpc/generated" \
  --ts_proto_opt="nestJs=true,returnObservable=true,esModuleInterop=true,outputEncodeMethods=false,outputJsonMethods=false,outputPartialMethods=false,outputClientImpl=false" \
  -I ./contracts \
  auth/v1/auth.proto
