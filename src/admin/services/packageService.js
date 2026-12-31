
import {
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
} from 'firebase/firestore'

import { db } from '../../firebase/firebase'

const packagesRef = collection(db, 'packages')

export function subscribeToPackages(callback, onError) {
  return onSnapshot(
    packagesRef,
    (snapshot) => {
      const packages = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      }))

      packages.sort((a, b) => {
        const dateA = a.createdAt?.toDate?.()?.getTime() || 0
        const dateB = b.createdAt?.toDate?.()?.getTime() || 0

        return dateB - dateA
      })

      callback(packages)
    },
    onError,
  )
}

function validatePackage(data) {
  if (!data.name?.trim()) {
    throw new Error('Please enter a package name.')
  }

  if (!data.category?.trim()) {
    throw new Error('Please select a photography category.')
  }

  if (!Number.isFinite(Number(data.price)) || Number(data.price) < 0) {
    throw new Error('Please enter a valid package price.')
  }
}

function preparePackageData(data) {
  validatePackage(data)

  return {
    name: data.name.trim(),
    category: data.category.trim(),
    description: data.description?.trim() || '',
    price: Number(data.price),
    duration: data.duration?.trim() || '',
    deliverables: Array.isArray(data.deliverables)
      ? data.deliverables.filter((item) => item.trim())
      : [],
    addOns: Array.isArray(data.addOns)
      ? data.addOns.filter((item) => item.name?.trim())
      : [],
    featured: Boolean(data.featured),
    status: data.status || 'Active',
    updatedAt: serverTimestamp(),
  }
}

export async function addPackage(data) {
  return addDoc(packagesRef, {
    ...preparePackageData(data),
    createdAt: serverTimestamp(),
  })
}

export async function updatePackage(packageId, data) {
  if (!packageId) {
    throw new Error('Package ID is required.')
  }

  return updateDoc(doc(db, 'packages', packageId), {
    ...preparePackageData(data),
  })
}

export async function deletePackage(packageId) {
  if (!packageId) {
    throw new Error('Package ID is required.')
  }

  return deleteDoc(doc(db, 'packages', packageId))
}
