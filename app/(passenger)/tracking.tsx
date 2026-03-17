import { useEffect, useRef, useState } from 'react'
import {
  View, Text, StyleSheet, TouchableOpacity,
  SafeAreaView, Animated, Platform
} from 'react-native'
import MapView, { Marker, Polyline } from 'react-native-maps'
import * as Location from 'expo-location'
import { useRouter, useLocalSearchParams } from 'expo-router'
import { supabase } from '../../lib/supabase'
import { subscribeToTrip, subscribeToDriverLocation, updateTripStatus } from '../../lib/realtime'
import { KUMASI_CENTER, DEFAULT_DELTA, getDirections, Coordinate } from '../../lib/maps'

type TripStatus = 'requesting' | 'accepted' | 'arriving' | 'onride' | 'completed' | 'cancelled'

const STATUS_STEPS = [
  { key: 'accepted',  label: 'Driver assigned',     emoji: '✅' },
  { key: 'arriving',  label: 'Driver on the way',   emoji: '🛺' },
  { key: 'onride',    label: 'You are on the ride', emoji: '🚀' },
  { key: 'completed', label: 'Arrived!',            emoji: '🎉' },
]

export default function TrackingScreen() {
  const router = useRouter()
  const { tripId, driverId } = useLocalSearchParams<{ tripId: string; driverId: string }>()
  const mapRef = useRef<MapView>(null)

  const [status, setStatus] = useState<TripStatus>('accepted')
  const [elapsed, setElapsed] = useState(0)
  const [driverLocation, setDriverLocation] = useState<Coordinate | null>(null)
  const [userLocation, setUserLocation] = useState<Coordinate | null>(null)
  const [routeCoords, setRouteCoords] = useState<Coordinate[]>([])
  const [driverProfile, setDriverProfile] = useState<any>(null)
  const [rating, setRating] = useState(0)

  const pulseAnim = useRef(new Animated.Value(1)).current
  const progressAnim = useRef(new Animated.Value(0)).current
  const slideAnim = useRef(new Animated.Value(40)).current

  // Get user location
  useEffect(() => {
    Location.requestForegroundPermissionsAsync().then(({ status }) => {
      if (status === 'granted') {
        Location.getCurrentPositionAsync({}).then((loc) => {
          setUserLocation({
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
          })
        })
      }
    })
  }, [])

  // Fetch driver profile
  useEffect(() => {
    if (!driverId) return
    supabase
      .from('profiles')
      .select('full_name, phone')
      .eq('id', driverId)
      .single()
      .then(({ data }) => { if (data) setDriverProfile(data) })
  }, [driverId])

  // Subscribe to trip status
  useEffect(() => {
    if (!tripId) return
    const channel = subscribeToTrip(tripId, (updated) => setStatus(updated.status))
    return () => { supabase.removeChannel(channel) }
  }, [tripId])

  // Subscribe to driver live location + draw route
  useEffect(() => {
    if (!driverId) return
    const channel = subscribeToDriverLocation(driverId, async (loc) => {
      const coord = { latitude: loc.latitude, longitude: loc.longitude }
      setDriverLocation(coord)

      // Draw route from driver to user
      if (userLocation) {
        const route = await getDirections(coord, userLocation)
        setRouteCoords(route)

        // Auto fit map
        mapRef.current?.fitToCoordinates([coord, userLocation], {
          edgePadding: { top: 100, right: 60, bottom: 60, left: 60 },
          animated: true,
        })
      }
    })
    return () => { supabase.removeChannel(channel) }
  }, [driverId, userLocation])

  // Pulse when waiting
  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.15, duration: 700, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1,    duration: 700, useNativeDriver: true }),
      ])
    )
    if (status === 'accepted') pulse.start()
    else pulse.stop()
    return () => pulse.stop()
  }, [status])

  // Progress bar
  useEffect(() => {
    const idx = STATUS_STEPS.findIndex((s) => s.key === status)
    Animated.timing(progressAnim, {
      toValue: idx >= 0 ? (idx + 1) / STATUS_STEPS.length : 0,
      duration: 600, useNativeDriver: false,
    }).start()
    slideAnim.setValue(40)
    Animated.spring(slideAnim, { toValue: 0, friction: 8, useNativeDriver: true }).start()
  }, [status])

  // Elapsed timer
  useEffect(() => {
    const t = setInterval(() => setElapsed((e) => e + 1), 1000)
    return () => clearInterval(t)
  }, [])

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60).toString().padStart(2, '0')
    const sec = (s % 60).toString().padStart(2, '0')
    return `${m}:${sec}`
  }

  const handleCancelTrip = async () => {
    if (tripId) await updateTripStatus(tripId, 'cancelled')
    router.replace('/(passenger)/home')
  }

  const currentStep = STATUS_STEPS.find((s) => s.key === status)
  const isCompleted = status === 'completed'
  const isCancelled = status === 'cancelled'

  return (
    <SafeAreaView style={styles.safe}>

      {/* Live map */}
      <View style={styles.mapArea}>
        <MapView
          ref={mapRef}
          style={styles.map}
          initialRegion={{ ...(userLocation ?? KUMASI_CENTER), ...DEFAULT_DELTA }}
          showsUserLocation
          showsMyLocationButton={false}
        >
          {driverLocation && (
            <Marker coordinate={driverLocation} title="Your driver">
              <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
                <Text style={{ fontSize: 28 }}>🛺</Text>
              </Animated.View>
            </Marker>
          )}
          {userLocation && (
            <Marker coordinate={userLocation} title="You">
              <Text style={{ fontSize: 22 }}>📍</Text>
            </Marker>
          )}
          {routeCoords.length > 0 && (
            <Polyline
              coordinates={routeCoords}
              strokeColor="#F97316"
              strokeWidth={3}
            />
          )}
        </MapView>

        {/* Top bar */}
        <View style={styles.topBar}>
          <View style={styles.elapsedBadge}>
            <Text style={styles.elapsedText}>⏱ {formatTime(elapsed)}</Text>
          </View>
          {tripId && (
            <View style={styles.tripIdBadge}>
              <Text style={styles.tripIdText}>#{tripId.slice(-6).toUpperCase()}</Text>
            </View>
          )}
        </View>

        {/* Progress bar */}
        <View style={styles.progressTrack}>
          <Animated.View
            style={[styles.progressFill, {
              width: progressAnim.interpolate({
                inputRange: [0, 1], outputRange: ['0%', '100%'],
              }),
            }]}
          />
        </View>
      </View>

      {/* Bottom card */}
      <Animated.View style={[styles.card, { transform: [{ translateY: slideAnim }] }]}>

        <View style={styles.stepsRow}>
          {STATUS_STEPS.map((step, i) => {
            const currentIdx = STATUS_STEPS.findIndex((s) => s.key === status)
            const done = i <= currentIdx
            return (
              <View key={step.key} style={styles.stepItem}>
                <View style={[styles.stepDot, done && styles.stepDotDone]}>
                  <Text style={styles.stepDotText}>{done ? '✓' : ''}</Text>
                </View>
                <Text style={[styles.stepLabel, done && styles.stepLabelDone]}>
                  {step.label}
                </Text>
              </View>
            )
          })}
        </View>

        {currentStep && (
          <View style={styles.statusHero}>
            <Text style={styles.statusEmoji}>{currentStep.emoji}</Text>
            <Text style={styles.statusText}>{currentStep.label}</Text>
          </View>
        )}

        {isCancelled && (
          <View style={styles.cancelledCard}>
            <Text style={styles.cancelledTitle}>Trip cancelled</Text>
            <TouchableOpacity style={styles.btn} onPress={() => router.replace('/(passenger)/home')}>
              <Text style={styles.btnText}>Back to home</Text>
            </TouchableOpacity>
          </View>
        )}

        {!isCompleted && !isCancelled && (
          <View style={styles.driverCard}>
            <View style={styles.driverAvatar}>
              <Text style={styles.driverAvatarText}>
                {driverProfile?.full_name?.charAt(0) ?? '?'}
              </Text>
            </View>
            <View style={styles.driverInfo}>
              <Text style={styles.driverName}>{driverProfile?.full_name ?? 'Your driver'}</Text>
              <Text style={styles.driverMeta}>{driverProfile?.phone ?? '···'}</Text>
              {driverLocation && (
                <Text style={styles.driverLive}>📍 Live location active</Text>
              )}
            </View>
            <View style={styles.driverActions}>
              <TouchableOpacity style={styles.actionBtn}>
                <Text style={styles.actionEmoji}>📞</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.actionBtn}>
                <Text style={styles.actionEmoji}>💬</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {isCompleted && (
          <View style={styles.completedCard}>
            <Text style={styles.completedTitle}>You've arrived! 🎉</Text>
            <Text style={styles.completedSub}>Rate your experience</Text>
            <View style={styles.starsRow}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity key={star} onPress={() => setRating(star)}>
                  <Text style={[styles.star, star <= rating && styles.starFilled]}>
                    {star <= rating ? '⭐' : '☆'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity style={styles.btn} onPress={() => router.replace('/(passenger)/home')}>
              <Text style={styles.btnText}>Done</Text>
            </TouchableOpacity>
          </View>
        )}

        {status === 'accepted' && (
          <TouchableOpacity style={styles.cancelBtn} onPress={handleCancelTrip}>
            <Text style={styles.cancelText}>Cancel ride</Text>
          </TouchableOpacity>
        )}
      </Animated.View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0F172A' },
  mapArea: { flex: 1, position: 'relative' },
  map: { flex: 1 },
  topBar: {
    position: 'absolute', top: 16, left: 16, right: 16,
    flexDirection: 'row', justifyContent: 'space-between',
  },
  elapsedBadge: {
    backgroundColor: '#1E293Bcc',
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
  },
  elapsedText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  tripIdBadge: {
    backgroundColor: '#1E293Bcc',
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
  },
  tripIdText: { color: '#F97316', fontSize: 13, fontWeight: '600' },
  progressTrack: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    height: 3, backgroundColor: '#1E293B', overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: '#F97316' },
  card: {
    backgroundColor: '#1E293B',
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 24, paddingBottom: Platform.OS === 'ios' ? 40 : 24,
  },
  stepsRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  stepItem: { alignItems: 'center', flex: 1 },
  stepDot: {
    width: 20, height: 20, borderRadius: 10,
    backgroundColor: '#0F172A', borderWidth: 1.5, borderColor: '#334155',
    justifyContent: 'center', alignItems: 'center', marginBottom: 4,
  },
  stepDotDone: { backgroundColor: '#F97316', borderColor: '#F97316' },
  stepDotText: { color: '#fff', fontSize: 9, fontWeight: '700' },
  stepLabel: { color: '#334155', fontSize: 9, textAlign: 'center' },
  stepLabelDone: { color: '#94A3B8' },
  statusHero: { alignItems: 'center', marginBottom: 20, gap: 6 },
  statusEmoji: { fontSize: 36 },
  statusText: { fontSize: 20, fontWeight: '700', color: '#fff' },
  driverCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#0F172A', borderRadius: 16,
    padding: 16, gap: 14, marginBottom: 12,
  },
  driverAvatar: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: '#F97316', justifyContent: 'center', alignItems: 'center',
  },
  driverAvatarText: { color: '#fff', fontSize: 20, fontWeight: '700' },
  driverInfo: { flex: 1 },
  driverName: { color: '#fff', fontSize: 15, fontWeight: '700', marginBottom: 2 },
  driverMeta: { color: '#94A3B8', fontSize: 12 },
  driverLive: { color: '#4ade80', fontSize: 11, marginTop: 4 },
  driverActions: { flexDirection: 'row', gap: 8 },
  actionBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: '#1E293B', justifyContent: 'center', alignItems: 'center',
  },
  actionEmoji: { fontSize: 18 },
  cancelledCard: { alignItems: 'center', gap: 16, paddingVertical: 8 },
  cancelledTitle: { fontSize: 20, fontWeight: '700', color: '#F87171' },
  completedCard: { alignItems: 'center', gap: 10 },
  completedTitle: { fontSize: 22, fontWeight: '700', color: '#fff' },
  completedSub: { fontSize: 14, color: '#94A3B8' },
  starsRow: { flexDirection: 'row', gap: 8 },
  star: { fontSize: 32, color: '#334155' },
  starFilled: { color: '#F97316' },
  cancelBtn: { alignItems: 'center', marginTop: 8 },
  cancelText: { color: '#F87171', fontSize: 14, fontWeight: '600' },
  btn: {
    backgroundColor: '#F97316', paddingVertical: 14,
    borderRadius: 14, alignItems: 'center', marginTop: 4, width: '100%',
  },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
})