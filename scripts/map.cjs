const fs = require('node:fs')
for (const name of ['maplibre-gl-worker.mjs', 'maplibre-gl-shared.mjs'])
  fs.copyFileSync('node_modules/maplibre-gl/dist/' + name, 'public/' + name)
