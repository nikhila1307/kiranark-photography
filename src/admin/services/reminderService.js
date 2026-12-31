
import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore'

import { db } from '../../firebase/firebase'

const reminderActionsRef = collection(db, 'reminderActions')

export function subscribeToReminderActions(callback, onError) {
  return onSnapshot(
    reminderActionsRef,
    (snapshot) => {
      callback(
        snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        })),
      )
    },
    onError,
  )
}

export function updateReminderAction(reminderId, data) {
  return setDoc(
    doc(db, 'reminderActions', reminderId),
    {
      ...data,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
}

export function deleteReminderAction(reminderId) {
  return deleteDoc(
    doc(db, 'reminderActions', reminderId),
  )
}
