import { useState, type FormEvent } from 'react'
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth'
import { Gamepad2 } from 'lucide-react'
import { firebaseAuth } from '../lib/firebase'

interface SignInScreenProps {
  initialError?: string | null
}

const googleProvider = new GoogleAuthProvider()
googleProvider.setCustomParameters({ prompt: 'select_account' })

export function SignInScreen({ initialError = null }: SignInScreenProps) {
  const [error, setError] = useState(initialError)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!firebaseAuth) {
      setError('A autenticação do Firebase não está configurada.')
      return
    }

    setBusy(true)
    setError(null)
    try {
      await signInWithPopup(firebaseAuth, googleProvider)
    } catch (cause) {
      setError(authErrorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-screen">
      <section className="auth-card" aria-labelledby="auth-heading">
        <span className="brand-mark"><Gamepad2 size={21} /></span>
        <p className="eyebrow">GAMES VAULT</p>
        <h1 id="auth-heading">Entre na sua conta</h1>
        <p>Sua biblioteca e seu progresso ficam privados na sua conta.</p>
        <form className="auth-form" onSubmit={handleSubmit}>
          {error && <div className="inline-alert" role="alert">{error}</div>}
          <button className="button button-primary" disabled={busy} type="submit">
            {busy ? 'Conectando ao Google…' : 'Continuar com Google'}
          </button>
          <p className="auth-provider-note">A autenticação é feita exclusivamente pelo Google.</p>
        </form>
      </section>
    </main>
  )
}

function authErrorMessage(error: unknown): string {
  if (error instanceof Error && 'code' in error && typeof error.code === 'string') {
    if (error.code === 'auth/popup-closed-by-user') return 'A janela de autenticação foi fechada antes de concluir.'
    if (error.code === 'auth/popup-blocked') return 'O navegador bloqueou a janela. Permita pop-ups para este site e tente novamente.'
    if (error.code === 'auth/unauthorized-domain') return 'Este domínio não está autorizado no Firebase Authentication.'
    if (error.code === 'auth/operation-not-allowed') return 'Ative o provedor Google nas configurações de Authentication do Firebase.'
    if (error.code === 'auth/too-many-requests') return 'Muitas tentativas. Aguarde e tente novamente.'
  }
  return 'Não foi possível autenticar com o Google. Verifique a conexão e tente novamente.'
}
