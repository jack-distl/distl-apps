import { useState } from 'react'
import { motion } from 'framer-motion'
import { useAuth } from '../hooks/useAuth'
import { supabase } from '../lib/supabase'
import { LoadingSpinner } from './LoadingSpinner'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Card, CardContent } from './ui/card'

function BrandPanel() {
  return (
    <div className="hidden lg:flex lg:w-1/2 bg-charcoal items-center justify-center relative overflow-hidden">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="text-center z-10"
      >
        <img
          src="/logos/distl-symbol-white.svg"
          alt=""
          className="w-20 h-20 mx-auto mb-8"
        />
        <img
          src="/logos/distl-type-white.svg"
          alt="Distl"
          className="h-8 mx-auto mb-4"
        />
        <p className="text-white/40 text-sm tracking-wide">
          Brand Purity. Digital Potency.
        </p>
      </motion.div>
      <div className="absolute bottom-0 left-0 right-0 h-1 bg-coral" />
      <div className="absolute top-0 right-0 w-96 h-96 bg-coral/5 rounded-full -translate-y-1/2 translate-x-1/2" />
      <div className="absolute bottom-0 left-0 w-64 h-64 bg-coral/5 rounded-full translate-y-1/2 -translate-x-1/2" />
    </div>
  )
}

function GoogleMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}

function MobileHeader() {
  return (
    <div className="lg:hidden text-center mb-8">
      <div className="w-12 h-12 bg-coral rounded-xl flex items-center justify-center mx-auto mb-4">
        <img src="/logos/distl-symbol-white.svg" alt="" className="w-7 h-7" />
      </div>
      <img
        src="/logos/distl-type-coral.svg"
        alt="Distl"
        className="h-5 mx-auto mb-2"
      />
      <p className="text-gray-400 text-xs tracking-wide">
        Brand Purity. Digital Potency.
      </p>
    </div>
  )
}

export function LoginPage({ onDevBypass }) {
  const { signIn, signInWithGoogle, resetPassword } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const [resetSent, setResetSent] = useState(false)
  const [resetLoading, setResetLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)

  // If Supabase isn't configured, show dev mode option
  if (!supabase) {
    return (
      <div className="min-h-screen flex">
        <BrandPanel />
        <div className="flex-1 flex items-center justify-center p-4 bg-cream">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="w-full max-w-sm"
          >
            <MobileHeader />
            <Card className="shadow-lg border-0">
              <CardContent className="p-6 text-center">
                <p className="text-gray-600 text-sm mb-4">
                  Supabase not configured — running in dev mode.
                </p>
                <Button onClick={onDevBypass} className="w-full">
                  Continue as Dev User
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    )
  }

  async function handleResetPassword() {
    if (!email) {
      setError('Enter your email address first.')
      return
    }
    setError(null)
    setResetLoading(true)

    const { error: resetError } = await resetPassword(email)

    setResetLoading(false)
    if (resetError) {
      setError(resetError.message)
    } else {
      setResetSent(true)
    }
  }

  async function handleGoogle() {
    setError(null)
    setGoogleLoading(true)
    const { error: googleError } = await signInWithGoogle()
    if (googleError) {
      setError('Google sign-in didn’t work. Try again, or use your email and password.')
      setGoogleLoading(false)
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    const { error: signInError } = await signIn(email, password)

    if (signInError) {
      setError('Invalid email or password.')
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex">
      <BrandPanel />

      <div className="flex-1 flex items-center justify-center p-4 bg-cream">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="w-full max-w-sm"
        >
          <MobileHeader />

          <Card className="shadow-lg border-0">
            <CardContent className="p-6">
              <h2 className="text-charcoal font-semibold text-lg mb-6 text-center">Sign in</h2>

              {error && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">
                  {error}
                </div>
              )}

              {resetSent && (
                <div className="mb-4 p-3 bg-green-50 border border-green-200 text-green-700 text-sm rounded-lg">
                  Check your email for a password reset link.
                </div>
              )}

              <Button
                type="button"
                variant="secondary"
                onClick={handleGoogle}
                disabled={googleLoading}
                className="w-full gap-2"
              >
                {googleLoading ? <LoadingSpinner size="sm" /> : (<><GoogleMark />Sign in with Google</>)}
              </Button>
              <p className="mt-2 text-xs text-gray-400 text-center">Use your distl.com.au Google account.</p>

              <div className="my-5 flex items-center gap-3 text-xs text-gray-400">
                <div className="h-px flex-1 bg-gray-200" />or with your password<div className="h-px flex-1 bg-gray-200" />
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                    Email
                  </label>
                  <Input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@distl.com.au"
                  />
                </div>

                <div>
                  <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
                    Password
                  </label>
                  <Input
                    id="password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>

                <Button type="submit" disabled={loading} className="w-full mt-2">
                  {loading ? <LoadingSpinner size="sm" /> : 'Sign in'}
                </Button>
              </form>

              <button
                type="button"
                onClick={handleResetPassword}
                disabled={resetLoading}
                className="mt-3 w-full text-sm text-gray-500 hover:text-coral transition-colors disabled:opacity-50"
              >
                {resetLoading ? 'Sending...' : 'Forgot password?'}
              </button>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  )
}
