
import {
  collection,
  onSnapshot,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  query,
} from 'firebase/firestore'

import { db } from '../../firebase/firebase'

const tasksRef = collection(db, 'tasks')

const allowedStatuses = [
  'To Do',
  'In Progress',
  'Review',
  'Completed',
]

const allowedPriorities = [
  'Low',
  'Medium',
  'High',
  'Urgent',
]

function validateTask(data) {
  if (!data.title?.trim()) {
    throw new Error('Please enter a task title.')
  }

  if (!allowedStatuses.includes(data.status)) {
    throw new Error('Please select a valid task status.')
  }

  if (!allowedPriorities.includes(data.priority)) {
    throw new Error('Please select a valid task priority.')
  }

  if (!data.dueDate) {
    throw new Error('Please select a due date.')
  }
}

function cleanTaskData(data) {
  validateTask(data)

  return {
    title: data.title.trim(),
    description: data.description?.trim() || '',
    status: data.status,
    priority: data.priority,
    dueDate: data.dueDate,

    // Keep the name for display and legacy compatibility.
    assignee: data.assignee?.trim() || '',

    // Store the actual Firestore team member ID.
    assigneeId: data.assigneeId || '',

    clientId: data.clientId || '',
    clientName: data.clientName?.trim() || '',
    bookingId: data.bookingId || '',
    projectId: data.projectId || '',
    updatedAt: serverTimestamp(),
  }
}

export function subscribeToTasks(callback, onError) {
  return onSnapshot(
    query(tasksRef),
    (snapshot) => {
      const tasks = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      }))

      tasks.sort((a, b) => {
        const dateA = a.dueDate || ''
        const dateB = b.dueDate || ''

        return dateA.localeCompare(dateB)
      })

      callback(tasks)
    },
    onError,
  )
}

export async function addTask(data) {
  const taskData = cleanTaskData(data)

  const taskRef = await addDoc(tasksRef, {
    ...taskData,
    createdAt: serverTimestamp(),
    completedAt:
      taskData.status === 'Completed'
        ? serverTimestamp()
        : null,
  })

  return taskRef.id
}

export async function updateTask(taskId, data) {
  if (!taskId) {
    throw new Error('Task record was not found.')
  }

  const taskData = cleanTaskData(data)

  await updateDoc(doc(tasksRef, taskId), {
    ...taskData,
    completedAt:
      taskData.status === 'Completed'
        ? serverTimestamp()
        : null,
  })

  return taskId
}

export async function updateTaskStatus(taskId, status) {
  if (!taskId) {
    throw new Error('Task record was not found.')
  }

  if (!allowedStatuses.includes(status)) {
    throw new Error('Please select a valid task status.')
  }

  await updateDoc(doc(tasksRef, taskId), {
    status,
    completedAt:
      status === 'Completed'
        ? serverTimestamp()
        : null,
    updatedAt: serverTimestamp(),
  })

  return taskId
}

export async function deleteTask(taskId) {
  if (!taskId) {
    throw new Error('Task record was not found.')
  }

  await deleteDoc(doc(tasksRef, taskId))

  return taskId
}
