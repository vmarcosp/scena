#!/usr/bin/env bash
set -euo pipefail
tag=$1
notes=$2
assets=$3
image=$4
digests=$5

# Resolve annotated tags to their commit as well as lightweight tags.
tag_sha=$(git ls-remote --tags origin "refs/tags/$tag" "refs/tags/$tag^{}" | awk 'END { print $1 }')
if [[ -n $tag_sha && $tag_sha != "$GITHUB_SHA" ]]; then
  printf 'Tag %s already points to %s.\n' "$tag" "$tag_sha" >&2
  exit 1
fi

release=$(gh api --paginate --slurp "repos/$GITHUB_REPOSITORY/releases?per_page=100" \
  | jq -c --arg tag "$tag" 'first(.[][] | select(.tag_name == $tag)) // empty')
if [[ -z $release ]]; then
  gh release create "$tag" --draft --target "$GITHUB_SHA" --title "$tag" --notes-file "$notes"
elif [[ $(jq -r .draft <<< "$release") = false ]]; then
  [[ $tag_sha = "$GITHUB_SHA" ]] || exit 1
  printf '%s is already published.\n' "$tag"
  exit 0
elif [[ $(jq -r .target_commitish <<< "$release") != "$GITHUB_SHA" ]]; then
  printf 'Draft release %s targets a different commit.\n' "$tag" >&2
  exit 1
fi

gh release upload "$tag" --clobber "$assets"/*.tar.gz "$assets/SHA256SUMS"
docker buildx imagetools create --tag "$image:$tag" \
  "$image@$(< "$digests/image-digest-amd64")" \
  "$image@$(< "$digests/image-digest-arm64")"
gh release edit "$tag" --draft=false
