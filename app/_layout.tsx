import { useEffect, useState } from 'react'
import { Slot, useRouter, useSegments } from 'expo-router'
import { supabase } from '../lib/supabase'
import { View, ActivityIndicator } from 'react-native'

export default function RootLayout() {
  const router = useRouter()
  const segments = useSegments()
  const [loading, setLoading] = useState(true)
  const [session, setSession] = useState<any>(null)
  const [role, setRole] = useState<string | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      setSession(session)
      if (session) {
        const { data } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', session.user.id)
          .single()
        setRole(data?.role ?? null)
      }
      setLoading(false)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
      if (!session) setRole(null)
    })

    return () => listener.subscription.unsubscribe()
  }, [])

  // Wait for router to be ready before redirecting
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 100)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (loading || !ready) return
    const inAuth = segments[0] === '(auth)'

    if (!session) {
      if (!inAuth) router.replace('/(auth)/login')
    } else {
      if (role === 'driver') router.replace('/(driver)/dashboard')
      else if (role === 'fleet') router.replace('/(fleet)/overview')
      else router.replace('/(passenger)/home')
    }
  }, [session, role, loading, ready])

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: '#0F172A', justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#F97316" />
      </View>
    )
  }

  return <Slot />
}