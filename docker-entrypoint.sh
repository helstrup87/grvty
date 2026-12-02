#!/bin/sh
set -e
# Apply pending database migrations, then start the app.
node node_modules/prisma/build/index.js migrate deploy
# Seed legal drafts and default settings (idempotent)
node prisma/seed.mjs
exec node server.js
