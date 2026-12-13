const DB_NAME = 'yenkasa_neural_audio_v1';
const STORE_NAME = 'clips';
const DB_VERSION = 1;

export interface CachedAudioEntry {
  key: string;
  blob: Blob;
  provider: string;
  voice: string;
  size: number;
  createdAt: number;
}

class NeuralAudioCache {
  private dbPromise: Promise<IDBDatabase | null> | null = null;
  private memoryFallback = new Map<string, CachedAudioEntry>();

  private openDB(): Promise<IDBDatabase | null> {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      return Promise.resolve(null);
    }

    if (!this.dbPromise) {
      this.dbPromise = new Promise(resolve => {
        try {
          const req = window.indexedDB.open(DB_NAME, DB_VERSION);
          req.onupgradeneeded = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
              db.createObjectStore(STORE_NAME, { keyPath: 'key' });
            }
          };
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
    }

    return this.dbPromise;
  }

  public makeKey(lang: string, voice: string, quality: string, gender: string, text: string): string {
    const clean = text.normalize('NFC').trim().toLowerCase();
    return `${lang}::${voice}::${quality}::${gender}::${clean}`;
  }

  public async get(key: string): Promise<CachedAudioEntry | null> {
    const memHit = this.memoryFallback.get(key);
    if (memHit) return memHit;

    const db = await this.openDB();
    if (!db) return null;

    return new Promise(resolve => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(key);
        req.onsuccess = () => {
          const result = req.result as CachedAudioEntry | undefined;
          if (result && result.blob) {
            this.memoryFallback.set(key, result);
            resolve(result);
          } else {
            resolve(null);
          }
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  public async set(key: string, blob: Blob, provider: string, voice: string): Promise<void> {
    const entry: CachedAudioEntry = {
      key,
      blob,
      provider,
      voice,
      size: blob.size,
      createdAt: Date.now()
    };

    this.memoryFallback.set(key, entry);

    const db = await this.openDB();
    if (!db) return;

    await new Promise<void>(resolve => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.put(entry);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  public async has(key: string): Promise<boolean> {
    const existing = await this.get(key);
    return existing !== null;
  }

  public async getStats(): Promise<{ count: number; totalBytes: number }> {
    const db = await this.openDB();
    if (!db) {
      let totalBytes = 0;
      this.memoryFallback.forEach(entry => {
        totalBytes += entry.size;
      });
      return { count: this.memoryFallback.size, totalBytes };
    }

    return new Promise(resolve => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.getAll();
        req.onsuccess = () => {
          const items = (req.result || []) as CachedAudioEntry[];
          const totalBytes = items.reduce((sum, item) => sum + (item.size || 0), 0);
          resolve({ count: items.length, totalBytes });
        };
        req.onerror = () => resolve({ count: 0, totalBytes: 0 });
      } catch {
        resolve({ count: 0, totalBytes: 0 });
      }
    });
  }

  public async clear(): Promise<void> {
    this.memoryFallback.clear();
    const db = await this.openDB();
    if (!db) return;

    await new Promise<void>(resolve => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }
}

export const neuralAudioCache = new NeuralAudioCache();
