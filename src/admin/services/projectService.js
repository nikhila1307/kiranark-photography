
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

const projectsRef = collection(db, 'projects')

export function subscribeToProjects(callback, onError) {
  return onSnapshot(
    projectsRef,
    (snapshot) => {
      const projects = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      }))

      callback(projects)
    },
    onError,
  )
}

export function createProject(data) {
  return addDoc(projectsRef, {
    ...data,
    projectStatus: data.projectStatus || 'Not Started',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}

export function updateProject(projectId, data) {
  return updateDoc(doc(db, 'projects', projectId), {
    ...data,
    updatedAt: serverTimestamp(),
  })
}

export function deleteProject(projectId) {
  return deleteDoc(doc(db, 'projects', projectId))
}
