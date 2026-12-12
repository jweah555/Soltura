const STORE = 'saved'

let opening: Promise<IDBDatabase> | null = null

function open() {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('soltura', 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onsuccess = () => {
      request.result.onclose = () => {
        opening = null
      }
      resolve(request.result)
    }
    request.onerror = () => {
      opening = null
      reject(request.error)
    }
  })
  return opening
}

export async function read<T>(key: string): Promise<T | undefined> {
  const database = await open()
  return new Promise((resolve, reject) => {
    const request = database.transaction(STORE).objectStore(STORE).get(key)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function write(prefix: string, change: (store: IDBObjectStore, keys: string[]) => void): Promise<void> {
  const database = await open()
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE, 'readwrite')
    const store = transaction.objectStore(STORE)
    const keys = store.getAllKeys(IDBKeyRange.bound(prefix, `${prefix}￿`))
    keys.onsuccess = () => change(store, keys.result as string[])
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error ?? new Error('Couldn’t save to this device.'))
  })
}
