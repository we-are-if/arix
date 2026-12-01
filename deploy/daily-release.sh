#!/usr/bin/env bash
set -euo pipefail

archive="${1:-/tmp/daily-app-dist.tgz}"
expected_sha256="${2:-}"
source_commit="${3:-unknown}"
current="/var/www/daily-app"
stamp="$(date +%Y%m%d-%H%M%S)"
next="/var/www/daily-app.next-${stamp}"
backup="/var/www/daily-app.prev-${stamp}"
activated=0

if [[ ! -f "$archive" ]]; then
  echo "Release archive not found: $archive" >&2
  exit 2
fi

actual_sha256="$(sha256sum "$archive" | awk '{print $1}')"
if [[ -n "$expected_sha256" && "$actual_sha256" != "$expected_sha256" ]]; then
  echo "Release SHA256 mismatch." >&2
  exit 3
fi

rollback() {
  if [[ "$activated" -eq 1 && -d "$backup" ]]; then
    rm -rf "$current"
    mv "$backup" "$current"
    nginx -t >/dev/null
    systemctl reload nginx
  fi
  rm -rf "$next"
}
trap rollback ERR

mkdir -p "$next"
tar -xzf "$archive" -C "$next"
test -f "$next/index.html"
test -d "$next/assets"
test -f "$next/sw.js"
grep -q 'AriX Daily' "$next/index.html"

release_number() {
  sed -n 's/.*daily-v\([0-9][0-9]*\).*/\1/p' "$1" | head -n 1
}

next_release="$(release_number "$next/sw.js")"
if [[ -z "$next_release" ]]; then
  echo "Daily release version is missing from sw.js." >&2
  rm -rf "$next"
  exit 4
fi

current_release=""
if [[ -f "$current/sw.js" ]]; then
  current_release="$(release_number "$current/sw.js")"
fi
if [[ -n "$current_release" && "$next_release" -le "$current_release" ]]; then
  echo "Refusing Daily release downgrade/reuse: current=v${current_release}, incoming=v${next_release}." >&2
  rm -rf "$next"
  exit 5
fi
chown -R www-data:www-data "$next"

if [[ -e "$current" ]]; then
  mv "$current" "$backup"
fi
mv "$next" "$current"
activated=1

nginx -t
systemctl reload nginx
curl -fsS -H 'Host: daily.arix.az' http://127.0.0.1/ >/dev/null

cat > /var/www/daily-app.release.json <<EOF
{"deployedAt":"$(date -Iseconds)","stamp":"$stamp","sha256":"$actual_sha256","backup":"$backup","releaseVersion":"v$next_release","sourceCommit":"$source_commit"}
EOF

trap - ERR
printf 'DEPLOY_STAMP=%s\n' "$stamp"
printf 'RELEASE_SHA256=%s\n' "$actual_sha256"
printf 'RELEASE_VERSION=v%s\n' "$next_release"
printf 'SOURCE_COMMIT=%s\n' "$source_commit"
printf 'ROLLBACK_SOURCE=%s\n' "$backup"
