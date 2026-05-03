const { autoUpdater } = require('electron-updater')
const { dialog } = require('electron')

function initUpdater() {
  autoUpdater.autoDownload = false

  autoUpdater.on('update-available', (info) => {
    dialog.showMessageBox({
      type: 'info',
      title: 'Update available',
      message: `Version ${info.version} is available. Download now?`,
      buttons: ['Download', 'Later']
    }).then(({ response }) => {
      if (response === 0) autoUpdater.downloadUpdate()
    })
  })

  autoUpdater.on('update-downloaded', () => {
    autoUpdater.quitAndInstall()
  })

  autoUpdater.checkForUpdates().catch(() => {})
}

module.exports = { initUpdater }
