#!/bin/bash
# Asks for the Atlas database user, tests it, then saves the connection to .env.local.
# .env.local is changed only if the test succeeds.
cd "$(dirname "$0")/.." || exit 1
# An address that is already saved is used again.
ATLAS_HOST=$(sed -nE 's#^MONGODB_URI="?mongodb\+srv://[^@]*@([^/?"]+).*#\1#p' .env.local 2>/dev/null)
[ -n "$ATLAS_HOST" ] || read -r -p "Cluster address (like cluster0.abc123.mongodb.net): " ATLAS_HOST
read -r -p "Database username: " ATLAS_USER
read -r -s -p "Database password (hidden while you type): " ATLAS_PASS
echo; echo "Testing the connection..."
export ATLAS_HOST ATLAS_USER ATLAS_PASS
exec node scripts/connect-atlas.mjs
