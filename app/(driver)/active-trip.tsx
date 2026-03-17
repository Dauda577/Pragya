import { useEffect, useRef, useState } from 'react'
import {
  View, Text, StyleSheet, TouchableOpacity,
  SafeAreaView, Animated, Platform, Dimensions
} from 'react-native'
import { useRouter } from 'expo-router'

const { height: SCREEN_HEIGHT } = Dimensions.get('window')

type Phase = 'to_pickup' | 'at_pickup' | 'to_destination' | 'completed'

const PHASES: { key: Phase; title: string; sub: string; emoji: string; action: string }[] = [
  {
    key: 'to_pickup',
    title: 'Head to pickup',
    sub: 'Kejetia Market',
    emoji: '🧭',
    action: 'I have arrived at pickup',
  },
  {
    key: 'at_pickup',
    title: 'Waiting for passenger',
    sub: 'Ama Owusu · ···8901',
    emoji: '⏳',
    action: 'Passenger is on board',
  },
  {
    key: 'to_destination',
    title: 'Head to destination',
    sub: 'KNUST Main Gate',
    emoji: '🛺',
    action: 'Complete trip',
  },
  {
    key: 'completed',
    title: 'Trip completed!',
    sub: 'GH₵ 7 earned',
    emoji: '🎉',
    action: 'Back to dashboard',
  },
]

const TRIP = {
  passenger: 'Ama Owusu',
  phone: '+233 24 567 8901',
  pickup: 'Kejetia Market',
  destination: 'KNUST Main Gate',
  fare: 'GH₵ 7',
  distance: '3.2 km',
  payment: 'MTN MoMo',
}

export default function ActiveTrip() {
  const router = useRouter()
  const [phaseIndex, setPhaseIndex] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const progressAnim = useRef(new Animated.Value(0)).current
  const slideAnim = useRef(new Animated.Value(0)).current

  const phase = PHASES[phaseIndex]

  // Elapsed timer
  useEffect(() => {
    const t = setInterval(() => setElapsed((e) => e + 1), 1000)
    return () => clearInterval(t)
  }, [])

  // Animate progress bar on phase change
  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: (phaseIndex + 1) / PHASES.length,
      duration: 500,
      useNativeDriver: false,
    }).start()

    // Slide in card
    slideAnim.setValue(40)
    Animated.spring(slideAnim, {
      toValue: 0, friction: 8, useNativeDriver: true,
    }).start()
  }, [phaseIndex])

  const handleAction = () => {
    if (phaseIndex < PHASES.length - 1) {
      setPhaseIndex((i) => i + 1)
    } else {
      router.replace('/(driver)/dashboard')
    }
  }

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60).toString().padStart(2, '0')
    const sec = (s % 60).toString().padStart(2, '0')
    return `${m}:${sec}`
  }

  const isCompleted = phase.key === 'completed'

  return (
    <SafeAreaView style={styles.safe}>

      {/* Map area */}
      <View style={styles.mapArea}>
        <View style={styles.mapPlaceholder}>
          <Text style={styles.mapEmoji}>{phase.emoji}</Text>
          <Text style={styles.mapNote}>Navigation map goes here</Text>
          <Text style={styles.mapSub}>
            {phase.key === 'to_pickup' && `Navigating to ${TRIP.pickup}`}
            {phase.key === 'at_pickup' && `Waiting at ${TRIP.pickup}`}
            {phase.key === 'to_destination' && `Navigating to ${TRIP.destination}`}
            {phase.key === 'completed' && 'Arrived at destination'}
          </Text>
        </View>

        {/* Top bar */}
        <View style={styles.topBar}>
          <View style={styles.elapsedBadge}>
            <Text style={styles.elapsedText}>⏱ {formatTime(elapsed)}</Text>
          </View>
          <View style={styles.phaseBadge}>
            <Text style={styles.phaseText}>
              Step {phaseIndex + 1} of {PHASES.length}
            </Text>
          </View>
        </View>

        {/* Progress bar on map */}
        <View style={styles.progressTrack}>
          <Animated.View
            style={[
              styles.progressFill,
              {
                width: progressAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0%', '100%'],
                }),
              },
            ]}
          />
        </View>
      </View>

      {/* Bottom card */}
      <Animated.View
        style={[styles.card, { transform: [{ translateY: slideAnim }] }]}
      >
        {/* Phase header */}
        <View style={styles.phaseHeader}>
          <View style={[styles.phaseIconCircle, isCompleted && styles.phaseIconCircleDone]}>
            <Text style={styles.phaseIcon}>{phase.emoji}</Text>
          </View>
          <View style={styles.phaseTitles}>
            <Text style={styles.phaseTitle}>{phase.title}</Text>
            <Text style={[styles.phaseSub, isCompleted && styles.phaseSubDone]}>
              {phase.sub}
            </Text>
          </View>
        </View>

        {/* Trip info */}
        {!isCompleted && (
          <View style={styles.tripInfo}>
            <View style={styles.tripRow}>
              <Text style={styles.tripDot}>📍</Text>
              <View>
                <Text style={styles.tripRowLabel}>Pickup</Text>
                <Text style={styles.tripRowVal}>{TRIP.pickup}</Text>
              </View>
            </View>
            <View style={styles.tripDivider} />
            <View style={styles.tripRow}>
              <Text style={styles.tripDot}>📌</Text>
              <View>
                <Text style={styles.tripRowLabel}>Destination</Text>
                <Text style={styles.tripRowVal}>{TRIP.destination}</Text>
              </View>
            </View>
          </View>
        )}

        {/* Passenger info row */}
        {!isCompleted && (
          <View style={styles.passengerRow}>
            <View style={styles.passengerAvatar}>
              <Text style={styles.passengerAvatarText}>
                {TRIP.passenger.charAt(0)}
              </Text>
            </View>
            <View style={styles.passengerInfo}>
              <Text style={styles.passengerName}>{TRIP.passenger}</Text>
              <Text style={styles.passengerPhone}>{TRIP.phone}</Text>
            </View>
            <View style={styles.passengerRight}>
              <Text style={styles.fareText}>{TRIP.fare}</Text>
              <Text style={styles.paymentText}>{TRIP.payment}</Text>
            </View>
            <View style={styles.contactBtns}>
              <TouchableOpacity style={styles.contactBtn}>
                <Text style={styles.contactEmoji}>📞</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.contactBtn}>
                <Text style={styles.contactEmoji}>💬</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Completed summary */}
        {isCompleted && (
          <View style={styles.completedSummary}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryKey}>Distance</Text>
              <Text style={styles.summaryVal}>{TRIP.distance}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryKey}>Payment</Text>
              <Text style={styles.summaryVal}>{TRIP.payment}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryKey}>Duration</Text>
              <Text style={styles.summaryVal}>{formatTime(elapsed)}</Text>
            </View>
            <View style={[styles.summaryRow, styles.summaryTotal]}>
              <Text style={styles.summaryTotalKey}>You earned</Text>
              <Text style={styles.summaryTotalVal}>{TRIP.fare}</Text>
            </View>
          </View>
        )}

        {/* Action button */}
        <TouchableOpacity
          style={[styles.actionBtn, isCompleted && styles.actionBtnDone]}
          onPress={handleAction}
        >
          <Text style={styles.actionBtnText}>{phase.action}</Text>
        </TouchableOpacity>

        {/* SOS button */}
        {!isCompleted && (
          <TouchableOpacity style={styles.sosBtn}>
            <Text style={styles.sosBtnText}>🆘 SOS Emergency</Text>
          </TouchableOpacity>
        )}
      </Animated.View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0F172A' },

  mapArea: { flex: 1, position: 'relative' },
  mapPlaceholder: {
    flex: 1, backgroundColor: '#0F172A',
    justifyContent: 'center', alignItems: 'center', gap: 8,
  },
  mapEmoji: { fontSize: 52 },
  mapNote: { fontSize: 14, color: '#334155' },
  mapSub: { fontSize: 12, color: '#475569', textAlign: 'center', paddingHorizontal: 40 },

  topBar: {
    position: 'absolute', top: 16, left: 16, right: 16,
    flexDirection: 'row', justifyContent: 'space-between',
  },
  elapsedBadge: {
    backgroundColor: '#1E293Bcc',
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
  },
  elapsedText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  phaseBadge: {
    backgroundColor: '#1E293Bcc',
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
  },
  phaseText: { color: '#F97316', fontSize: 13, fontWeight: '600' },

  progressTrack: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    height: 3, backgroundColor: '#1E293B', overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: '#F97316' },

  card: {
    backgroundColor: '#1E293B',
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: Platform.OS === 'ios' ? 40 : 24,
  },

  phaseHeader: {
    flexDirection: 'row', alignItems: 'center',
    gap: 14, marginBottom: 20,
  },
  phaseIconCircle: {
    width: 52, height: 52, borderRadius: 26,
    backgroundColor: '#0F172A',
    justifyContent: 'center', alignItems: 'center',
  },
  phaseIconCircleDone: { backgroundColor: '#052e16' },
  phaseIcon: { fontSize: 26 },
  phaseTitles: { flex: 1 },
  phaseTitle: { color: '#fff', fontSize: 18, fontWeight: '700' },
  phaseSub: { color: '#94A3B8', fontSize: 13, marginTop: 2 },
  phaseSubDone: { color: '#4ade80', fontWeight: '600' },

  tripInfo: {
    backgroundColor: '#0F172A',
    borderRadius: 14, padding: 16, marginBottom: 14,
  },
  tripRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  tripDot: { fontSize: 16, marginTop: 2 },
  tripRowLabel: { color: '#475569', fontSize: 11, marginBottom: 2 },
  tripRowVal: { color: '#fff', fontSize: 14, fontWeight: '600' },
  tripDivider: {
    height: 1, backgroundColor: '#1E293B',
    marginVertical: 10, marginLeft: 28,
  },

  passengerRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#0F172A',
    borderRadius: 14, padding: 14,
    gap: 10, marginBottom: 16,
  },
  passengerAvatar: {
    width: 42, height: 42, borderRadius: 21,
    backgroundColor: '#F97316',
    justifyContent: 'center', alignItems: 'center',
  },
  passengerAvatarText: { color: '#fff', fontSize: 18, fontWeight: '700' },
  passengerInfo: { flex: 1 },
  passengerName: { color: '#fff', fontSize: 14, fontWeight: '600' },
  passengerPhone: { color: '#64748B', fontSize: 12, marginTop: 2 },
  passengerRight: { alignItems: 'flex-end' },
  fareText: { color: '#F97316', fontSize: 15, fontWeight: '700' },
  paymentText: { color: '#64748B', fontSize: 11, marginTop: 2 },
  contactBtns: { flexDirection: 'row', gap: 6 },
  contactBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: '#1E293B',
    justifyContent: 'center', alignItems: 'center',
  },
  contactEmoji: { fontSize: 16 },

  completedSummary: {
    backgroundColor: '#0F172A',
    borderRadius: 14, padding: 16, marginBottom: 16,
  },
  summaryRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    paddingVertical: 6,
  },
  summaryKey: { color: '#475569', fontSize: 13 },
  summaryVal: { color: '#CBD5E1', fontSize: 13 },
  summaryTotal: {
    borderTopWidth: 1, borderTopColor: '#1E293B',
    marginTop: 6, paddingTop: 12,
  },
  summaryTotalKey: { color: '#fff', fontSize: 15, fontWeight: '700' },
  summaryTotalVal: { color: '#4ade80', fontSize: 18, fontWeight: '700' },

  actionBtn: {
    backgroundColor: '#F97316',
    paddingVertical: 16, borderRadius: 14,
    alignItems: 'center', marginBottom: 10,
  },
  actionBtnDone: { backgroundColor: '#16a34a' },
  actionBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },

  sosBtn: {
    alignItems: 'center', paddingVertical: 10,
  },
  sosBtnText: { color: '#F87171', fontSize: 13, fontWeight: '600' },
})


