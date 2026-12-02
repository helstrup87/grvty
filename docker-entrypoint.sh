#!/bin/sh
set -e
# Apply pending database migrations, then start the app.
node node_modules/prisma/build/index.js migrate deploy
exec node server.js
