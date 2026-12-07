import { EventEmitter } from 'node:events';
export const bus = new EventEmitter();
bus.setMaxListeners(100);
/** Dipanggil saat data/pengaturan berubah => layar TV refresh otomatis. */
export const notifyDisplays = (module) => bus.emit('update', { module, at: Date.now() });
