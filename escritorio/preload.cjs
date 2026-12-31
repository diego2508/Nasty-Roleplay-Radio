const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('radioPC', {
  bind: (key) => ipcRenderer.invoke('radio', 'bind', key),
  ptt: (fn) => ipcRenderer.on('radio-ptt', (_, down) => fn(down)),
  pause: (fn) => ipcRenderer.on('radio-pause', fn),
  pin: (value) => ipcRenderer.invoke('radio', 'pin', value),
  remember: (value) => ipcRenderer.invoke('radio', 'remember', value),
  restore: () => ipcRenderer.invoke('radio', 'restore'),
  forget: () => ipcRenderer.invoke('radio', 'forget'),
})
