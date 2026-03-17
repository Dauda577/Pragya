import { useState } from 'react'
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, SafeAreaView, KeyboardAvoidingView,
  Platform, ActivityIndicator, Image
} from 'react-native'
import { useRouter } from 'expo-router'
import { supabase } from '../../lib/supabase'

export default function LoginScreen() {
  const router = useRouter()
  const [phone, setPhone] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const formatPhone = (raw: string) => {
    const digits = raw.replace(/\D/g, '')
    if (digits.startsWith('0')) return '+233' + digits.slice(1)
    if (digits.startsWith('233')) return '+' + digits
    return '+233' + digits
  }

  const handleSendOTP = async () => {
    setError('')
    if (phone.replace(/\D/g, '').length < 9) {
      setError('Please enter a valid Ghana phone number')
      return
    }
    setLoading(true)
    const formatted = formatPhone(phone)
    const { error } = await supabase.auth.signInWithOtp({ phone: formatted })
    setLoading(false)
    if (error) {
      setError(error.message)
    } else {
      router.push({ pathname: '/(auth)/otp', params: { phone: formatted } })
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Logo / brand */}
        <View style={styles.hero}>
          <View style={styles.logoCircle}>
            <Text style={styles.logoText}>P</Text>
          </View>
          <Text style={styles.brand}>Pragya</Text>
          <Text style={styles.tagline}>Your ride, anywhere in Kumasi</Text>
        </View>

        {/* Form */}
        <View style={styles.card}>
          <Text style={styles.label}>Phone number</Text>

          <View style={styles.inputRow}>
            <View style={styles.prefix}>
              <Text style={styles.prefixText}>🇬🇭 +233</Text>
            </View>
            <TextInput
              style={styles.input}
              placeholder="XX XXX XXXX"
              placeholderTextColor="#9CA3AF"
              keyboardType="phone-pad"
              value={phone}
              onChangeText={(t) => {
                setError('')
                setPhone(t)
              }}
              maxLength={10}
            />
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <TouchableOpacity
            style={[styles.btn, loading && styles.btnDisabled]}
            onPress={handleSendOTP}
            disabled={loading}
          >
            {loading
              ? <ActivityIndicator color="#fff" />
              : <Text style={styles.btnText}>Send OTP</Text>
            }
          </TouchableOpacity>

          <Text style={styles.note}>
            We'll send a verification code via SMS
          </Text>
        </View>

        {/* Role hint */}
        <View style={styles.roles}>
          <Text style={styles.rolesLabel}>Signing in as</Text>
          <View style={styles.roleRow}>
            {['Passenger', 'Driver', 'Fleet owner'].map((r) => (
              <View key={r} style={styles.roleChip}>
                <Text style={styles.roleChipText}>{r}</Text>
              </View>
            ))}
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0F172A' },
  container: { flex: 1, justifyContent: 'center', paddingHorizontal: 24 },

  hero: { alignItems: 'center', marginBottom: 40 },
  logoCircle: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: '#F97316',
    justifyContent: 'center', alignItems: 'center',
    marginBottom: 12,
  },
  logoText: { fontSize: 40, fontWeight: '700', color: '#fff' },
  brand: { fontSize: 32, fontWeight: '700', color: '#fff', letterSpacing: 1 },
  tagline: { fontSize: 14, color: '#94A3B8', marginTop: 4 },

  card: {
    backgroundColor: '#1E293B',
    borderRadius: 20,
    padding: 24,
    marginBottom: 32,
  },
  label: { fontSize: 14, color: '#94A3B8', marginBottom: 10, fontWeight: '500' },

  inputRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  prefix: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 12,
    marginRight: 8,
  },
  prefixText: { color: '#fff', fontSize: 15, fontWeight: '500' },
  input: {
    flex: 1,
    backgroundColor: '#0F172A',
    color: '#fff',
    fontSize: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 12,
    letterSpacing: 2,
  },

  error: { color: '#F87171', fontSize: 13, marginBottom: 12 },

  btn: {
    backgroundColor: '#F97316',
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
  },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },

  note: { textAlign: 'center', color: '#475569', fontSize: 12, marginTop: 14 },

  roles: { alignItems: 'center' },
  rolesLabel: { color: '#475569', fontSize: 12, marginBottom: 10 },
  roleRow: { flexDirection: 'row', gap: 8 },
  roleChip: {
    borderWidth: 1, borderColor: '#334155',
    borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6,
  },
  roleChipText: { color: '#94A3B8', fontSize: 12 },
})