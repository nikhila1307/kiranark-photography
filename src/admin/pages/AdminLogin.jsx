
import { useState } from 'react'
import { signInWithEmailAndPassword } from 'firebase/auth'
import { auth } from '../../firebase/firebase'
import { useNavigate } from 'react-router-dom'
import { Eye, EyeOff } from 'lucide-react'
import { useAdminAuth } from '../context/useAdminAuth'

export default function AdminLogin() {
  const navigate = useNavigate()
  const { accessError } = useAdminAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleLogin(e) {
    e.preventDefault()
    setError('')
    setSubmitting(true)

    try {
      const result = await signInWithEmailAndPassword(
        auth,
        email.trim(),
        password
      )

      if (result.user) {
        navigate('/admin', { replace: true })
      }
    } catch (err) {
      console.error('Firebase login error:', err)
      setError(err.message || 'Login failed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#171A18] px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-10 text-center">
          <img
            src="/kiranark-luxury-logo.png"
            alt="Kiranark Luxury Photography"
            className="mx-auto mb-4 block w-[min(100%,220px)]"
          />

          <p className="mt-3 text-[10px] uppercase tracking-[0.35em] text-[#A58B69]">
            Studio management
          </p>
        </div>

        <div className="rounded-3xl border border-white/10 bg-[#202521] p-7 shadow-2xl sm:p-10">
          <h2 className="font-serif text-2xl text-[#F3F0E8]">
            Welcome back
          </h2>

          <p className="mt-2 text-sm text-[#9EA39A]">
            Sign in to access your studio.
          </p>

          <form onSubmit={handleLogin} className="mt-8 space-y-5">
            <div>
              <label className="mb-2 block text-xs text-[#C5C7C0]">
                Email address
              </label>

              <input
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-white/10 bg-[#171A18] px-4 py-3.5 text-sm text-white outline-none transition focus:border-[#A58B69]"
              />
            </div>

            <div>
              <label className="mb-2 block text-xs text-[#C5C7C0]">
                Password
              </label>

              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-white/10 bg-[#171A18] px-4 py-3.5 pr-12 text-sm text-white outline-none transition focus:border-[#A58B69]"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9EA39A] hover:text-[#F3F0E8]"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {(error || accessError) && (
              <div className="break-words rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-300">
                {error || accessError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#A58B69] py-3.5 text-sm font-medium text-[#171A18] transition hover:bg-[#C0A584] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-[#777D75]">
            Private studio workspace
          </p>
        </div>

        <p className="mt-8 text-center text-xs tracking-wide text-[#777D75]">
          © KIRANARK Photography
        </p>
      </div>
    </div>
  )
}
