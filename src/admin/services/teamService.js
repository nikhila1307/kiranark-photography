
import {
  collection,
  doc,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore'

import { db } from '../../firebase/firebase'

const teamRef = collection(db, 'teamMembers')

export function subscribeToTeamMembers(callback, onError) {
  return onSnapshot(
    teamRef,
    (snapshot) => {
      const members = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      }))

      members.sort((a, b) => {
        const dateA = a.createdAt?.toDate?.()?.getTime() || 0
        const dateB = b.createdAt?.toDate?.()?.getTime() || 0

        return dateB - dateA
      })

      callback(members)
    },
    onError,
  )
}

function validateMember(data) {
  if (!data.name?.trim()) {
    throw new Error('Team member name is required.')
  }

  if (!data.role?.trim()) {
    throw new Error('Please enter the team member role.')
  }

  if (data.email?.trim()) {
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

    if (!emailPattern.test(data.email.trim())) {
      throw new Error('Please enter a valid email address.')
    }
  }
}

function prepareMemberData(data) {
  return {
    name: data.name.trim(),
    email: data.email?.trim() || '',
    phone: data.phone?.trim() || '',
    role: data.role.trim(),
    department: data.department?.trim() || '',
    joiningDate: data.joiningDate || '',
    status: data.status || 'Active',
    notes: data.notes?.trim() || '',
  }
}

export async function addTeamMember(data) {
  validateMember(data)

  return addDoc(teamRef, {
    ...prepareMemberData(data),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}

export async function updateTeamMember(memberId, data) {
  if (!memberId) {
    throw new Error('Team member ID is required.')
  }

  validateMember(data)

  return updateDoc(doc(db, 'teamMembers', memberId), {
    ...prepareMemberData(data),
    updatedAt: serverTimestamp(),
  })
}

export async function deleteTeamMember(memberId) {
  if (!memberId) {
    throw new Error('Team member ID is required.')
  }

  return deleteDoc(doc(db, 'teamMembers', memberId))
}
