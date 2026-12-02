#!/bin/sh
set -e
# Apply pending database migrations, then start the app.
prisma migrate deploy --schema prisma/schema.prisma
# Seed legal drafts and default settings (idempotent)
node prisma/seed.mjs
exec node server.js
