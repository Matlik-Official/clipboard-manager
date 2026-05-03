const { getConfig } = require('@electron-forge/plugin-vite/dist/config/vite.renderer.config')
const { mergeConfig } = require('vite')
const react = require('@vitejs/plugin-react')
const tailwindcss = require('@tailwindcss/vite').default
const path = require('path')

module.exports = (forgeEnv) => mergeConfig(getConfig(forgeEnv), {
  root: path.join(__dirname, 'src/renderer'),
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.join(__dirname, 'src/renderer'),
    },
  },
})
