#!/usr/bin/env bash
# Builds both client variants into deploy/, which is what .cpanel.yml ships.
#
# The build runs here, not on the host: cPanel's deploy shell has no node on
# PATH, and two variants have to come out of one commit.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CLIENT="$ROOT/client"
DEPLOY="$ROOT/deploy"

API_URL="https://api.khalidahammed.com"
WEB_ORIGIN="https://khalidahammed.com"
UPWORK_ORIGIN="https://upwork.khalidahammed.com"

# Inline environment wins over client/.env: Vite copies matching process.env
# keys over the file's values last, and process.loadEnvFile leaves an already
# set value alone. Both checked against the installed versions.
#
# REQUIRE_CATALOGUE stops the build when the API does not answer in full: a
# release without its project pages would take them out of search.
build() {
  local flag="$1" origin="$2" out="$3"

  ( cd "$CLIENT" \
    && VITE_API_URL="$API_URL" \
       VITE_IS_UPWORK="$flag" \
       SITE_ORIGIN="$origin" \
       SITEMAP_API_URL="${CATALOGUE_API_URL:-$API_URL}" \
       REQUIRE_CATALOGUE=1 \
       npm run build )

  rm -rf "$out"
  mkdir -p "$out"
  rsync -a --exclude '.catalogue.json' "$CLIENT/${DIST_DIR:-dist}/" "$out/"
}

echo "==> normal"
# Its .htaccess comes with the build, see client/scripts/prerender.mjs and csp.mjs.
build false "$WEB_ORIGIN" "$DEPLOY/web"

echo "==> upwork"
build true "$UPWORK_ORIGIN" "$DEPLOY/upwork"
cp "$ROOT/scripts/htaccess/upwork.htaccess" "$DEPLOY/upwork/.htaccess"
# Open on purpose. Who may not read a page never sees its noindex and can still
# list the bare address, and LinkedIn and X would show no preview of a link.
printf 'User-agent: *\nAllow: /\n' > "$DEPLOY/upwork/robots.txt"
rm -f "$DEPLOY"/upwork/indexnow-*.txt
# Written for the first, compared for the second: its build wrote it already.
node "$CLIENT/scripts/csp.mjs" "$DEPLOY/upwork"
node "$CLIENT/scripts/csp.mjs" "$DEPLOY/web"

# The upwork build must not carry the contact address at all, not merely avoid
# rendering it. Rolldown folds the isUpwork constant and drops the branch --
# this is what catches the day it stops doing that. The second check is the
# control: it proves the first one is capable of failing.
if grep -rq 'khalidahammeduzzal' "$DEPLOY/upwork/assets"; then
  echo "FAIL: contact address is present in the upwork bundle." >&2
  exit 1
fi
if ! grep -rq 'khalidahammeduzzal' "$DEPLOY/web/assets"; then
  echo "FAIL: contact address is missing from the normal bundle." >&2
  exit 1
fi

# The same for its pages and data, with the same kind of control. The API's own
# address is the one thing on that domain the copy needs.
PERSONAL='khalidahammeduzzal|@gmail\.com|(^|[^.[:alnum:]-])(www\.)?khalidahammed\.com|linkedin\.com/in/|uploads/assets/'
if [ -e "$DEPLOY/upwork/pages" ] || [ -e "$DEPLOY/upwork/sitemap.xml" ] \
  || grep -rqE "$PERSONAL" "$DEPLOY/upwork"; then
  echo "FAIL: the upwork copy names the personal site, its contacts or the CV." >&2
  grep -rlE "$PERSONAL" "$DEPLOY/upwork" >&2 || true
  exit 1
fi
# Pages one press away that show the contact address, see REACHES_ME in present.js.
LEADS="github\.com/khalid999devs([\"'\`?]|/Khalid-s-|/golden-dot-)|goldendotbd\.com|id=app\.piccove|figma\.com/design/(6vj7AuSx|hWLVs3KY)"
if grep -rqE "$LEADS" "$DEPLOY/upwork"; then
  echo "FAIL: the upwork copy links to a page that shows the contact address." >&2
  grep -rlE "$LEADS" "$DEPLOY/upwork" >&2 || true
  exit 1
fi
if ! grep -rqE "$LEADS" "$DEPLOY/web/assets"; then
  echo "FAIL: those links are missing from the normal bundle." >&2
  exit 1
fi
if ! grep -q 'content="noindex' "$DEPLOY/upwork/index.html"; then
  echo "FAIL: the upwork page is missing its noindex tag." >&2
  exit 1
fi
if ! grep -qE "$PERSONAL" "$DEPLOY/web/pages/home.html"; then
  echo "FAIL: the static home page is missing its links." >&2
  exit 1
fi

echo
echo "web    $(du -sh "$DEPLOY/web" | cut -f1)"
echo "upwork $(du -sh "$DEPLOY/upwork" | cut -f1)"
echo
echo "Next: commit deploy/ with the source, then: npm run deploy"
echo "  or: git push, then cPanel -> Git Version Control -> Update from Remote -> Deploy HEAD Commit"
