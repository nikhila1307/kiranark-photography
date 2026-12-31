import { useEffect, useState } from 'react'
import { doc, getDoc } from 'firebase/firestore'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { auth, db } from '../../firebase/firebase'
import { AdminAuthContext } from './adminAuthContextValue'

export function AdminAuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [accessError, setAccessError] = useState('')

  useEffect(() => {
    let active = true
    let authChange = 0

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      const currentChange = ++authChange
      setLoading(true)

      if (!currentUser) {
        if (active && currentChange === authChange) {
          setUser(null)
          setLoading(false)
        }
        return
      }

      try {
        const administrator = await getDoc(
          doc(db, 'administrators', currentUser.uid),
        )

        if (!active || currentChange !== authChange) return

        if (administrator.data()?.role !== 'admin') {
          setUser(null)
          setAccessError(
            'This account is not authorized to access the studio workspace.',
          )
          try {
            await signOut(auth)
          } catch (error) {
            console.error('Unauthorized account sign-out failed:', error)
          }
          return
        }

        setUser(currentUser)
        setAccessError('')
      } catch (error) {
        console.error('Administrator access verification failed:', error)
        if (!active || currentChange !== authChange) return

        setUser(null)
        setAccessError(
          'Unable to verify administrator access. Please try again.',
        )
        try {
          await signOut(auth)
        } catch (signOutError) {
          console.error('Administrator verification sign-out failed:', signOutError)
        }
      } finally {
        if (active && currentChange === authChange) {
          setLoading(false)
        }
      }
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  async function logout() {
    await signOut(auth)
    setAccessError('')
  }

  return (
    <AdminAuthContext.Provider
      value={{ user, loading, logout, accessError }}
    >
      {children}
    </AdminAuthContext.Provider>
  )
}