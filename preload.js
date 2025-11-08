const { contextBridge } = require('electron');

// Expose a tiny, safe API to the renderer
contextBridge.exposeInMainWorld('api', {
  electronVersion: () => process.versions.electron || 'unknown',
});
