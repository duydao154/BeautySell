import { useEffect, useMemo, useState } from 'react'
import { fetchIsSuperuser, getSession, onAuthStateChange } from '@/utils/auth'
import { AuthContext } from '@/context/authContext'

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  // Role of the signed-in user: { userId, isSuperuser }. null until checked.
  const [role, setRole] = useState(null)

  useEffect(() => {
    getSession().then((currentSession) => {
      setSession(currentSession)
      setLoading(false)
    })

    const {
      data: { subscription },
    } = onAuthStateChange((_event, currentSession) => {
      setSession(currentSession)
      setLoading(false)
    })

    return () => subscription.unsubscribe()
  }, [])

  const userId = session?.user?.id ?? null

  useEffect(() => {
    if (!userId) return
    let cancelled = false

    fetchIsSuperuser()
      .then((isSuperuser) => {
        if (!cancelled) setRole({ userId, isSuperuser })
      })
      .catch(() => {
        if (!cancelled) setRole({ userId, isSuperuser: false })
      })

    return () => {
      cancelled = true
    }
  }, [userId])

  const roleReady = !userId || role?.userId === userId

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      loading: loading || !roleReady,
      isAuthenticated: Boolean(session),
      isSuperuser: Boolean(userId && role?.userId === userId && role.isSuperuser),
    }),
    [session, loading, roleReady, userId, role],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
