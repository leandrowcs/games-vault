import { useState, type FormEvent } from 'react'
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth'
import { Gamepad2 } from 'lucide-react'
import { firebaseAuth } from '../lib/firebase'

interface SignInScreenProps {
  initialError?: string | null
}

export function SignInScreen({ initialError = null }: SignInScreenProps) {
  const [isRegistering, setIsRegistering] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(initialError)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!firebaseAuth) return
    setBusy(true)
    setError(null)
    try {
      if (isRegistering) {
        await createUserWithEmailAndPassword(firebaseAuth, email.trim(), password)
      } else {
        await signInWithEmailAndPassword(firebaseAuth, email.trim(), password)
      }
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
        <h1 id="auth-heading">{isRegistering ? 'Crie sua conta' : 'Entre na sua conta'}</h1>
        <p>Seu progresso e sua biblioteca ficam privados na sua conta.</p>
        <form className="auth-form" onSubmit={handleSubmit}>
          <label className="form-field">
            E-mail
            <input autoComplete="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </label>
          <label className="form-field">
            Senha
            <input autoComplete={isRegistering ? 'new-password' : 'current-password'} type="password" minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} required />
          </label>
          {error && <div className="inline-alert" role="alert">{error}</div>}
          <button className="button button-primary" disabled={busy} type="submit">
            {busy ? 'Aguarde…' : isRegistering ? 'Criar conta' : 'Entrar'}
          </button>
          <button className="auth-switch" onClick={() => { setIsRegistering((value) => !value); setError(null) }} type="button">
            {isRegistering ? 'Já tem uma conta? Entrar' : 'Primeira vez aqui? Criar conta'}
          </button>
        </form>
      </section>
    </main>
  )
}

function authErrorMessage(error: unknown): string {
  if (!(error instanceof Error)) return 'Não foi possível autenticar. Tente novamente.'
  if ('code' in error && typeof error.code === 'string') {
    if (error.code === 'auth/email-already-in-use') return 'Este e-mail já possui uma conta.'
    if (error.code === 'auth/invalid-credential') return 'E-mail ou senha inválidos.'
    if (error.code === 'auth/weak-password') return 'A senha deve ter pelo menos 6 caracteres.'
    if (error.code === 'auth/too-many-requests') return 'Muitas tentativas. Aguarde e tente novamente.'
  }
  return 'Não foi possível autenticar. Verifique a conexão e tente novamente.'
}
