import { useState, useRef, useEffect } from 'react'
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, SafeAreaView, KeyboardAvoidingView,
  Platform, ActivityIndicator, NativeSyntheticEvent,
  TextInputKeyPressEventData
} from 'react-native'
import { useRouter, useLocalSearchParams } from 'expo-router'
import { supabase } from '../../lib/supabase'

const OTP_LENGTH = 6

export default function OTPScreen() {
  const router = useRouter()
  const { phone } = useLocalSearchParams<{ phone: string }>()
  const [otp, setOtp] = useState<string[]>(Array(OTP_LENGTH).fill(''))
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [resendTimer, setResendTimer] = useState(30)
  const inputs = useRef<(TextInput | null)[]>([])

  // Countdown timer for resend
  useEffect(() => {
    if (resendTimer === 0) return
    const t = setTimeout(() => setResendTimer((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [resendTimer])

  const handleChange = (val: string, index: number) => {
    if (!/^\d*$/.test(val)) return
    const updated = [...otp]
    updated[index] = val.slice(-1)
    setOtp(updated)
    setError('')
    if (val && index < OTP_LENGTH - 1) {
      inputs.current[index + 1]?.focus()
    }
    if (updated.every((d) => d !== '') && updated.join('').length === OTP_LENGTH) {
      verifyOTP(updated.join(''))
    }
  }

  const handleKeyPress = (
    e: NativeSyntheticEvent<TextInputKeyPressEventData>,
    index: number
  ) => {
    if (e.nativeEvent.key === 'Backspace' && !otp[index] && index > 0) {
      inputs.current[index - 1]?.focus()
    }
  }

  const verifyOTP = async (code: string) => {
    setLoading(true)
    setError('')
    const { data, error } = await supabase.auth.verifyOtp({
      phone: phone as string,
      token: code,
      type: 'sms',
    })
    if (error) {
      setLoading(false)
      setError('Invalid code. Please try again.')
      setOtp(Array(OTP_LENGTH).fill(''))
      inputs.current[0]?.focus()
      return
    }

    // Check if profile exists
    const { data: profile } = await supabase
      .from('profiles')
      .select('role, onboarded')
      .eq('id', data.user!.id)
      .single()

    setLoading(false)

    if (!profile || !profile.onboarded) {
      router.replace('/(auth)/role-select')
    } else if (profile.role === 'driver') {
      router.replace('/(driver)/dashboard')
    } else if (profile.role === 'fleet') {
      router.replace('/(fleet)/overview')
    } else {
      router.replace('/(passenger)/home')
    }
  }

  const handleResend = async () => {
    setResendTimer(30)
    setOtp(Array(OTP_LENGTH).fill(''))
    setError('')
    await supabase.auth.signInWithOtp({ phone: phone as string })
    inputs.current[0]?.focus()
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Back */}
        <TouchableOpacity style={styles.back} onPress={() => router.back()}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>

        {/* Header */}
        <View style={styles.header}>
          <View style={styles.iconCircle}>
            <Text style={styles.iconText}>📱</Text>
          </View>
          <Text style={styles.title}>Verify your number</Text>
          <Text style={styles.subtitle}>
            Enter the 6-digit code sent to
          </Text>
          <Text style={styles.phone}>{phone}</Text>
        </View>

        {/* OTP boxes */}
        <View style={styles.otpRow}>
          {otp.map((digit, i) => (
            <TextInput
              key={i}
              ref={(el) => (inputs.current[i] = el)}
              style={[
                styles.otpBox,
                digit ? styles.otpBoxFilled : null,
                error ? styles.otpBoxError : null,
              ]}
              value={digit}
              onChangeText={(v) => handleChange(v, i)}
              onKeyPress={(e) => handleKeyPress(e, i)}
              keyboardType="number-pad"
              maxLength={1}
              selectTextOnFocus
              caretHidden
            />
          ))}
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        {/* Loading indicator */}
        {loading && (
          <View style={styles.loadingRow}>
            <ActivityIndicator color="#F97316" />
            <Text style={styles.loadingText}>Verifying…</Text>
          </View>
        )}

        {/* Resend */}
        <View style={styles.resendRow}>
          {resendTimer > 0 ? (
            <Text style={styles.resendTimer}>
              Resend code in{' '}
              <Text style={styles.resendTimerBold}>{resendTimer}s</Text>
            </Text>
          ) : (
            <TouchableOpacity onPress={handleResend}>
              <Text style={styles.resendLink}>Resend code</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Manual verify button (fallback) */}
        <TouchableOpacity
          style={[
            styles.btn,
            (otp.join('').length < OTP_LENGTH || loading) && styles.btnDisabled,
          ]}
          onPress={() => verifyOTP(otp.join(''))}
          disabled={otp.join('').length < OTP_LENGTH || loading}
        >
          <Text style={styles.btnText}>Verify & continue</Text>
        </TouchableOpacity>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0F172A' },
  container: { flex: 1, paddingHorizontal: 24, paddingTop: 20 },

  back: { marginBottom: 32 },
  backText: { color: '#94A3B8', fontSize: 15 },

  header: { alignItems: 'center', marginBottom: 40 },
  iconCircle: {
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: '#1E293B',
    justifyContent: 'center', alignItems: 'center',
    marginBottom: 20,
  },
  iconText: { fontSize: 32 },
  title: { fontSize: 26, fontWeight: '700', color: '#fff', marginBottom: 8 },
  subtitle: { fontSize: 14, color: '#94A3B8' },
  phone: { fontSize: 16, color: '#F97316', fontWeight: '600', marginTop: 4 },

  otpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  otpBox: {
    width: 48, height: 58,
    borderRadius: 12,
    backgroundColor: '#1E293B',
    borderWidth: 1.5,
    borderColor: '#334155',
    color: '#fff',
    fontSize: 24,
    fontWeight: '700',
    textAlign: 'center',
  },
  otpBoxFilled: {
    borderColor: '#F97316',
    backgroundColor: '#1E293B',
  },
  otpBoxError: {
    borderColor: '#F87171',
  },

  error: {
    color: '#F87171', fontSize: 13,
    textAlign: 'center', marginBottom: 12,
  },

  loadingRow: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 8, marginBottom: 16,
  },
  loadingText: { color: '#94A3B8', fontSize: 14 },

  resendRow: { alignItems: 'center', marginBottom: 32 },
  resendTimer: { color: '#475569', fontSize: 13 },
  resendTimerBold: { color: '#94A3B8', fontWeight: '600' },
  resendLink: { color: '#F97316', fontSize: 14, fontWeight: '600' },

  btn: {
    backgroundColor: '#F97316',
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
  },
  btnDisabled: { opacity: 0.4 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
})