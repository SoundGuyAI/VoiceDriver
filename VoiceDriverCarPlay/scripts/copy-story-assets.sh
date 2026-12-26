#!/bin/bash
# Copy the existing VoiceDriver recordings and captions into the app bundle.
# Source files stay unchanged.
set -euo pipefail

ROOT="$(cd "${SRCROOT}/.." && pwd)"
DEST="${TARGET_BUILD_DIR}/${UNLOCALIZED_RESOURCES_FOLDER_PATH}"

if [[ ! -d "${ROOT}/public/audio" ]]; then
  echo "error: missing story audio at ${ROOT}/public/audio" >&2
  exit 1
fi

mkdir -p "${DEST}/audio"
rsync -a --delete "${ROOT}/public/audio/" "${DEST}/audio/"
cp "${ROOT}/story.json" "${DEST}/story.json"
cp "${ROOT}/cypher-full.json" "${DEST}/cypher-full.json"
