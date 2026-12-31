
import {
  collection,
  addDoc,
  onSnapshot,
  doc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore'

import { db } from '../../firebase/firebase'

const albumsRef = collection(db, 'albums')

export function subscribeToAlbums(callback, onError) {
  return onSnapshot(
    albumsRef,
    (snapshot) => {
      const albums = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      }))

      callback(albums)
    },
    onError,
  )
}

export function createAlbum(data) {
  return addDoc(albumsRef, {
    ...data,
    albumStatus: data.albumStatus || 'Selection',
    photoCount: Number(data.photoCount || 0),
    pageCount: Number(data.pageCount || 0),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}

export function updateAlbum(albumId, data) {
  return updateDoc(doc(db, 'albums', albumId), {
    ...data,
    photoCount: Number(data.photoCount || 0),
    pageCount: Number(data.pageCount || 0),
    updatedAt: serverTimestamp(),
  })
}

export function deleteAlbum(albumId) {
  return deleteDoc(doc(db, 'albums', albumId))
}
