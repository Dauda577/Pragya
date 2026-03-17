import { useState } from 'react'
import {
  View, Text, TouchableOpacity, StyleSheet,
  SafeAreaView, ActivityIndicator, ScrollView
} from 'react-native'
import { useRouter } from 'expo-router'
import { supabase } from '../../lib/supabase'

type Role = 'passenger' | 'driver' | 'fleet'

const ROLES = [
  {
    id: 'passenger' as Role,
    emoji: '🧑‍💼',
    title: 'Passenger',
    description: 'Book a Pragya ride quickly and easily anywhere in Kumasi',
    perks: ['Instant booking', 'Live tracking', 'Multiple payment options'],
  },
  {
    id: 'driver' as Role,
    emoji: '🛺',
    title: 'Driver',
    description: 'Accept trips, earn money and manage your rides on the go',
    perks: ['Set your own hours', 'Daily earnings summary', 'Navigation built-in'],
  },
  {
    id: 'fleet' as Role,
    emoji: '🏢',
    title: 'Fleet Owner',
    description: 'Manage multiple Pragyas, drivers and track your business',
    perks: ['Driver management', 'Revenue analytics', 'Fare zone control'],
  },
]

export default function RoleSelectScreen() {
  const router = useRouter()
  const [selected, setSelected] = useState<Role | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleContinue = async () => {
    if (!selected) return
    setLoading(true)
    setError('')

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      setError('Session expired. Please log in again.')
      setLoading(false)
      return
    }

    const { error: upsertError } = await supabase
      .from('profiles')
      .upsert({
        id: user.id,
        phone: user.phone,
        role: selected,
        onboarded: true,
        created_at: new Date().toISOString(),
      })

    setLoading(false)

    if (upsertError) {
      setError('Something went wrong. Please try again.')
      return
    }

    if (selected === 'driver') router.replace('/(driver)/dashboard')
    else if (selected === 'fleet') router.replace('/(fleet)/overview')
    else router.replace('/(passenger)/home')
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>How will you use Pragya?</Text>
          <Text style={styles.subtitle}>
            Choose your role — you can only pick one
          </Text>
        </View>

        {/* Role cards */}
        {ROLES.map((role) => {
          const isSelected = selected === role.id
          return (
            <TouchableOpacity
              key={role.id}
              style={[styles.card, isSelected && styles.cardSelected]}
              onPress={() => setSelected(role.id)}
              activeOpacity={0.85}
            >
              {/* Top row */}
              <View style={styles.cardTop}>
                <View style={[styles.emojiCircle, isSelected && styles.emojiCircleSelected]}>
                  <Text style={styles.emoji}>{role.emoji}</Text>
                </View>
                <View style={styles.cardTitles}>
                  <Text style={[styles.roleTitle, isSelected && styles.roleTitleSelected]}>
                    {role.title}
                  </Text>
                  <Text style={styles.roleDesc}>{role.description}</Text>
                </View>
                <View style={[styles.radio, isSelected && styles.radioSelected]}>
                  {isSelected && <View style={styles.radioDot} />}
                </View>
              </View>

              {/* Perks */}
              {isSelected && (
                <View style={styles.perks}>
                  {role.perks.map((perk) => (
                    <View key={perk} style={styles.perkRow}>
                      <Text style={styles.perkDot}>✓</Text>
                      <Text style={styles.perkText}>{perk}</Text>
                    </View>
                  ))}
                </View>
              )}
            </TouchableOpacity>
          )
        })}

        {error ? <Text style={styles.error}>{error}</Text> : null}

        {/* Continue button */}
        <TouchableOpacity
          style={[styles.btn, (!selected || loading) && styles.btnDisabled]}
          onPress={handleContinue}
          disabled={!selected || loading}
        >
          {loading
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.btnText}>
                Continue as {selected ? ROLES.find(r => r.id === selected)?.title : '...'}
              </Text>
          }
        </TouchableOpacity>

        <Text style={styles.note}>
          Your role determines what you see in the app
        </Text>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0F172A' },
  container: { paddingHorizontal: 24, paddingTop: 48, paddingBottom: 40 },

  header: { marginBottom: 32 },
  title: { fontSize: 28, fontWeight: '700', color: '#fff', marginBottom: 8 },
  subtitle: { fontSize: 14, color: '#94A3B8' },

  card: {
    backgroundColor: '#1E293B',
    borderRadius: 18,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: '#1E293B',
  },
  cardSelected: {
    borderColor: '#F97316',
    backgroundColor: '#1E293B',
  },

  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  emojiCircle: {
    width: 52, height: 52, borderRadius: 26,
    backgroundColor: '#0F172A',
    justifyContent: 'center', alignItems: 'center',
  },
  emojiCircleSelected: {
    backgroundColor: '#431407',
  },
  emoji: { fontSize: 26 },

  cardTitles: { flex: 1 },
  roleTitle: {
    fontSize: 17, fontWeight: '700',
    color: '#CBD5E1', marginBottom: 4,
  },
  roleTitleSelected: { color: '#F97316' },
  roleDesc: { fontSize: 13, color: '#64748B', lineHeight: 18 },

  radio: {
    width: 22, height: 22, borderRadius: 11,
    borderWidth: 2, borderColor: '#334155',
    justifyContent: 'center', alignItems: 'center',
    marginTop: 2,
  },
  radioSelected: { borderColor: '#F97316' },
  radioDot: {
    width: 10, height: 10,
    borderRadius: 5, backgroundColor: '#F97316',
  },

  perks: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#334155',
    gap: 8,
  },
  perkRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  perkDot: { color: '#F97316', fontSize: 14, fontWeight: '700' },
  perkText: { color: '#94A3B8', fontSize: 13 },

  error: {
    color: '#F87171', fontSize: 13,
    textAlign: 'center', marginBottom: 16,
  },

  btn: {
    backgroundColor: '#F97316',
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  btnDisabled: { opacity: 0.4 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },

  note: {
    textAlign: 'center',
    color: '#334155',
    fontSize: 12,
    marginTop: 16,
  },
})