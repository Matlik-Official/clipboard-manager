const { getConfig } = require('@electron-forge/plugin-vite/dist/config/vite.main.config')
const { mergeConfig } = require('vite')

module.exports = (forgeEnv) => mergeConfig(getConfig(forgeEnv), {
  build: {
    rollupOptions: {
      external: ['uiohook-napi', 'electron-updater', 'node:sqlite'],
    },
  },
})
