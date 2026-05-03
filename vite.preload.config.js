const { getConfig } = require('@electron-forge/plugin-vite/dist/config/vite.preload.config')

module.exports = (forgeEnv) => getConfig(forgeEnv)
