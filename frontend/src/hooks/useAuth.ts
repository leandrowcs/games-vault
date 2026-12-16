import { useEffect, useState } from 'react'
import { onAuthStateChanged, type User } from 'firebase/auth'
import { firebaseAuth } from '../lib/firebase'

interface AuthState {
  user: User | null
  loading: boolean
  error: string | null
}

export function useAuth(): AuthState {
  const [state, setState] = useState<AuthState>({
    user: null,
    loading: Boolean(firebaseAuth),
    error: null,
  })

  useEffect(() => {
    if (!firebaseAuth) return

    return onAuthStateChanged(
      firebaseAuth,
      (user) => setState({ user, loading: false, error: null }),
      (error) => setState({ user: null, loading: false, error: error.message }),
    )
  }, [])

  return state
}
