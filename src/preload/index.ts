import { contextBridge, ipcRenderer } from 'electron';
import type { Api } from '../shared';

const api: Api = {
  info: () => ipcRenderer.invoke('info'),
  chooseFolder: () => ipcRenderer.invoke('chooseFolder'),
  create: (password) => ipcRenderer.invoke('create', password),
  unlock: (password) => ipcRenderer.invoke('unlock', password),
  recover: (recoveryKey, password) => ipcRenderer.invoke('recover', recoveryKey, password),
  recoveryKey: () => ipcRenderer.invoke('recoveryKey'),
  newRecoveryKey: (password) => ipcRenderer.invoke('newRecoveryKey', password),
  setPassword: (password) => ipcRenderer.invoke('setPassword', password),
  lock: () => ipcRenderer.invoke('lock'),
  reload: () => ipcRenderer.invoke('reload'),
  save: (mutations) => ipcRenderer.invoke('save', mutations),
  resolve: (type, id, changeId) => ipcRenderer.invoke('resolve', type, id, changeId),
  refreshQuotes: () => ipcRenderer.invoke('refreshQuotes'),
  market: () => ipcRenderer.invoke('market'),
  chooseMarket: (source, key) => ipcRenderer.invoke('chooseMarket', source, key),
  searchListings: (text) => ipcRenderer.invoke('searchListings', text),
  refreshMarket: () => ipcRenderer.invoke('refreshMarket'),
  move: (to) => ipcRenderer.invoke('move', to),
  stay: () => ipcRenderer.invoke('stay'),
};

contextBridge.exposeInMainWorld('hajs', api);
