#!/usr/bin/env bash

# Updates docker testcontainer image hashes for Synapse & MAS
set -e

function update_image () {
    local IMAGE="$1"
    local PATH="$2"
    local TAG="${IMAGE#*:}"

    docker pull "$IMAGE"
    local INSPECT=$(docker inspect --format='{{index .RepoDigests 0}}' "$IMAGE")
    local DIGEST=${INSPECT#*@}
    sed -i "s/const TAG.*/const TAG = \"$TAG@$DIGEST\";/" "$2"
    echo "Updated $IMAGE to $DIGEST"
}

update_image "ghcr.io/element-hq/synapse:develop" "playwright/testcontainers/synapse.ts"
update_image "ghcr.io/element-hq/matrix-authentication-service:main" "playwright/testcontainers/mas.ts"
