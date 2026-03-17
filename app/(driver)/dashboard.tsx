import { useEffect, useRef, useState } from 'react'
import {
  View, Text, StyleSheet, TouchableOpacity,
  SafeAreaView, ScrollView, Animated, Switch, Platform
} from 'react-native'
import { useRouter } from 'expo-router'
import { supabase } from '../../lib/supabase'
import { upsertDriverLocation, subscribeToNewTrips } from '../../lib/realtime'
import * as Location from 'expo-location'

type TripRequest = {
  id: string
  passenger: string
  pickup: string
  destination: string
  distance: string
  fare: string
  eta: string
}

const DEMO_REQUEST: TripRequest = {
  id: 'trip_001',
  passenger: 'Ama Owusu',
  pickup: 'Kejetia Market',
  destination: 'KNUST Main Gate',
  distance: '3.2 km',
  fare: 'GH₵ 7',
  eta: '2 min away',
}

const RECENT_TRIPS = [
  { id: '1', destination: 'Suame Magazine',  fare: 'GH₵ 5', time: '10:32 AM', status: 'completed' },
  { id: '2', destination: 'Manhyia Palace',  fare: 'GH₵ 8', time: '09:14 AM', status: 'completed' },
  { id: '3', destination: 'Adum Post Office',fare: 'GH₵ 4', time: '08:50 AM', status: 'completed' },
]

export default function DriverDashboard() {
  const router = useRouter()
  const [online, setOnline] = useState(false)
  const [driverName, setDriverName] = useState('Driver')
  const [incomingRequest, setIncomingRequest] = useState<TripRequest | null>(null)
  const [requestTimer, setRequestTimer] = useState(15)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const locationInterval = useRef<ReturnType<typeof setInterval> | null>(null)
  const slideAnim = useRef(new Animated.Value(300)).current
  const pulseAnim = useRef(new Animated.Value(1)).current
  const onlineAnim = useRef(new Animated.Value(0)).current

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user?.phone) setDriverName('···' + user.phone.slice(-4))
    })
  }, [])

  // Animate online status change + start/stop GPS + listen for trips
  useEffect(() => {
    let channel: any = null

    Animated.timing(onlineAnim, {
      toValue: online ? 1 : 0,
      duration: 400,
      useNativeDriver: false,
    }).start()

    const startOnline = async () => {
      const { status } = await Location.requestForegroundPermissionsAsync()
      if (status !== 'granted') return

      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // Push GPS location every 5 seconds
      locationInterval.current = setInterval(async () => {
        const loc = await Location.getCurrentPositionAsync({})
        await upsertDriverLocation({
          driverId: user.id,
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
          heading: loc.coords.heading ?? 0,
          isOnline: true,
        })
      }, 5000)

      // Listen for new trip requests from passengers
      channel = subscribeToNewTrips((trip) => {
        showIncomingRequest({
          ...DEMO_REQUEST,
          id: trip.id,
          pickup: trip.pickup,
          destination: trip.destination,
          fare: `GH₵ ${trip.fare}`,
        })
      })
    }

    const stopOnline = async () => {
      if (locationInterval.current) clearInterval(locationInterval.current)
      if (channel) supabase.removeChannel(channel)
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        await upsertDriverLocation({
          driverId: user.id,
          latitude: 0,
          longitude: 0,
          isOnline: false,
        })
      }
    }

    if (online) startOnline()
    else stopOnline()

    return () => {
      if (locationInterval.current) clearInterval(locationInterval.current)
      if (channel) supabase.removeChannel(channel)
    }
  }, [online])

  // Pulse animation when online
  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.08, duration: 900, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1,    duration: 900, useNativeDriver: true }),
      ])
    )
    if (online) pulse.start()
    else { pulse.stop(); pulseAnim.setValue(1) }
    return () => pulse.stop()
  }, [online])

  const showIncomingRequest = (request: TripRequest) => {
    setIncomingRequest(request)
    setRequestTimer(15)
    Animated.spring(slideAnim, {
      toValue: 0, friction: 8, useNativeDriver: true,
    }).start()
    timerRef.current = setInterval(() => {
      setRequestTimer((t) => {
        if (t <= 1) { dismissRequest(); return 0 }
        return t - 1
      })
    }, 1000)
  }

  const dismissRequest = () => {
    if (timerRef.current) clearInterval(timerRef.current)
    Animated.timing(slideAnim, {
      toValue: 300, duration: 300, useNativeDriver: true,
    }).start(() => setIncomingRequest(null))
  }

  const handleAccept = async () => {
    if (!incomingRequest) return
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      await supabase
        .from('trips')
        .update({ driver_id: user.id, status: 'accepted' })
        .eq('id', incomingRequest.id)
    }
    dismissRequest()
    router.push('/(driver)/active-trip')
  }

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    router.replace('/(auth)/login')
  }

  const bgColor = onlineAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['#1E293B', '#052e16'],
  })

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView showsVerticalScrollIndicator={false}>

        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Welcome back,</Text>
            <Text style={styles.name}>{driverName} 🛺</Text>
          </View>
          <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}>
            <Text style={styles.signOutText}>Sign out</Text>
          </TouchableOpacity>
        </View>

        <Animated.View style={[styles.onlineCard, { backgroundColor: bgColor }]}>
          <View style={styles.onlineLeft}>
            <Animated.Text style={[styles.onlineDot, { transform: [{ scale: pulseAnim }] }]}>
              {online ? '🟢' : '🔴'}
            </Animated.Text>
            <View>
              <Text style={styles.onlineTitle}>
                {online ? 'You are online' : 'You are offline'}
              </Text>
              <Text style={styles.onlineSub}>
                {online ? 'Waiting for trip requests…' : 'Go online to start earning'}
              </Text>
            </View>
          </View>
          <Switch
            value={online}
            onValueChange={setOnline}
            trackColor={{ false: '#334155', true: '#16a34a' }}
            thumbColor={online ? '#fff' : '#94A3B8'}
          />
        </Animated.View>

        <View style={styles.earningsRow}>
          {[
            { emoji: '💰', value: 'GH₵ 17', label: 'Today' },
            { emoji: '🛺', value: '3',       label: 'Trips' },
            { emoji: '⭐', value: '4.8',     label: 'Rating' },
            { emoji: '🕐', value: '2.4h',    label: 'Online' },
          ].map((item) => (
            <View key={item.label} style={styles.earningsCard}>
              <Text style={styles.earningsEmoji}>{item.emoji}</Text>
              <Text style={styles.earningsValue}>{item.value}</Text>
              <Text style={styles.earningsLabel}>{item.label}</Text>
            </View>
          ))}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick actions</Text>
          <View style={styles.actionsRow}>
            {[
              { emoji: '📊', label: 'Earnings',    route: '/(driver)/earnings' },
              { emoji: '🗺️', label: 'My zones',    route: null },
              { emoji: '📋', label: 'Trip history', route: null },
              { emoji: '⚙️', label: 'Settings',    route: null },
            ].map((a) => (
              <TouchableOpacity
                key={a.label}
                style={styles.actionCard}
                onPress={() => a.route && router.push(a.route as any)}
              >
                <Text style={styles.actionEmoji}>{a.emoji}</Text>
                <Text style={styles.actionLabel}>{a.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent trips</Text>
          {RECENT_TRIPS.map((trip) => (
            <View key={trip.id} style={styles.tripRow}>
              <View style={styles.tripIcon}>
                <Text style={styles.tripIconText}>📍</Text>
              </View>
              <View style={styles.tripInfo}>
                <Text style={styles.tripDest}>{trip.destination}</Text>
                <Text style={styles.tripTime}>{trip.time}</Text>
              </View>
              <View style={styles.tripRight}>
                <Text style={styles.tripFare}>{trip.fare}</Text>
                <View style={styles.tripStatus}>
                  <Text style={styles.tripStatusText}>✓ Done</Text>
                </View>
              </View>
            </View>
          ))}
        </View>

      </ScrollView>

      {/* Incoming trip request overlay */}
      {incomingRequest && (
        <Animated.View style={[styles.requestOverlay, { transform: [{ translateY: slideAnim }] }]}>
          <View style={styles.timerBar}>
            <View style={[styles.timerFill, { width: `${(requestTimer / 15) * 100}%` }]} />
          </View>
          <View style={styles.requestHeader}>
            <Text style={styles.requestTitle}>New trip request 🛺</Text>
            <Text style={styles.requestTimer}>{requestTimer}s</Text>
          </View>
          <View style={styles.requestDetails}>
            <View style={styles.requestRow}>
              <Text style={styles.requestDot}>📍</Text>
              <View>
                <Text style={styles.requestDotLabel}>Pickup</Text>
                <Text style={styles.requestLocation}>{incomingRequest.pickup}</Text>
              </View>
            </View>
            <View style={styles.requestDivider} />
            <View style={styles.requestRow}>
              <Text style={styles.requestDot}>📌</Text>
              <View>
                <Text style={styles.requestDotLabel}>Destination</Text>
                <Text style={styles.requestLocation}>{incomingRequest.destination}</Text>
              </View>
            </View>
          </View>
          <View style={styles.requestMeta}>
            <View style={styles.requestMetaItem}>
              <Text style={styles.requestMetaVal}>{incomingRequest.distance}</Text>
              <Text style={styles.requestMetaKey}>Distance</Text>
            </View>
            <View style={styles.requestMetaItem}>
              <Text style={styles.requestMetaVal}>{incomingRequest.fare}</Text>
              <Text style={styles.requestMetaKey}>Fare</Text>
            </View>
            <View style={styles.requestMetaItem}>
              <Text style={styles.requestMetaVal}>{incomingRequest.eta}</Text>
              <Text style={styles.requestMetaKey}>Pickup ETA</Text>
            </View>
          </View>
          <View style={styles.requestBtns}>
            <TouchableOpacity style={styles.declineBtn} onPress={dismissRequest}>
              <Text style={styles.declineBtnText}>Decline</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.acceptBtn} onPress={handleAccept}>
              <Text style={styles.acceptBtnText}>Accept 🛺</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      )}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0F172A' },
  header: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 24, paddingTop: 20, paddingBottom: 16,
  },
  greeting: { color: '#64748B', fontSize: 13 },
  name: { color: '#fff', fontSize: 22, fontWeight: '700', marginTop: 2 },
  signOutBtn: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
  },
  signOutText: { color: '#F87171', fontSize: 13, fontWeight: '600' },
  onlineCard: {
    marginHorizontal: 24, borderRadius: 18,
    padding: 20, flexDirection: 'row',
    justifyContent: 'space-between', alignItems: 'center', marginBottom: 20,
  },
  onlineLeft: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  onlineDot: { fontSize: 24 },
  onlineTitle: { color: '#fff', fontSize: 16, fontWeight: '700' },
  onlineSub: { color: '#94A3B8', fontSize: 12, marginTop: 2 },
  earningsRow: {
    flexDirection: 'row', gap: 10, paddingHorizontal: 24, marginBottom: 24,
  },
  earningsCard: {
    flex: 1, backgroundColor: '#1E293B',
    borderRadius: 14, padding: 12, alignItems: 'center', gap: 4,
  },
  earningsEmoji: { fontSize: 20 },
  earningsValue: { color: '#fff', fontSize: 16, fontWeight: '700' },
  earningsLabel: { color: '#64748B', fontSize: 11 },
  section: { paddingHorizontal: 24, marginBottom: 24 },
  sectionTitle: {
    color: '#94A3B8', fontSize: 12, fontWeight: '600',
    textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 14,
  },
  actionsRow: { flexDirection: 'row', gap: 10 },
  actionCard: {
    flex: 1, backgroundColor: '#1E293B',
    borderRadius: 14, padding: 14, alignItems: 'center', gap: 6,
  },
  actionEmoji: { fontSize: 22 },
  actionLabel: { color: '#94A3B8', fontSize: 11, fontWeight: '500' },
  tripRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#1E293B', borderRadius: 14,
    padding: 14, marginBottom: 10, gap: 12,
  },
  tripIcon: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: '#0F172A', justifyContent: 'center', alignItems: 'center',
  },
  tripIconText: { fontSize: 16 },
  tripInfo: { flex: 1 },
  tripDest: { color: '#fff', fontSize: 14, fontWeight: '600' },
  tripTime: { color: '#64748B', fontSize: 12, marginTop: 2 },
  tripRight: { alignItems: 'flex-end', gap: 4 },
  tripFare: { color: '#F97316', fontSize: 15, fontWeight: '700' },
  tripStatus: {
    backgroundColor: '#052e16', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8,
  },
  tripStatusText: { color: '#4ade80', fontSize: 11, fontWeight: '600' },
  requestOverlay: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: '#1E293B',
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 24, paddingBottom: Platform.OS === 'ios' ? 40 : 24,
    shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 20, elevation: 20,
  },
  timerBar: {
    height: 4, backgroundColor: '#0F172A',
    borderRadius: 2, marginBottom: 16, overflow: 'hidden',
  },
  timerFill: { height: '100%', backgroundColor: '#F97316', borderRadius: 2 },
  requestHeader: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 16,
  },
  requestTitle: { color: '#fff', fontSize: 18, fontWeight: '700' },
  requestTimer: { color: '#F97316', fontSize: 20, fontWeight: '700' },
  requestDetails: {
    backgroundColor: '#0F172A', borderRadius: 14, padding: 16, marginBottom: 16,
  },
  requestRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  requestDot: { fontSize: 18, marginTop: 2 },
  requestDotLabel: { color: '#475569', fontSize: 11, marginBottom: 2 },
  requestLocation: { color: '#fff', fontSize: 14, fontWeight: '600' },
  requestDivider: {
    height: 1, backgroundColor: '#1E293B', marginVertical: 12, marginLeft: 30,
  },
  requestMeta: {
    flexDirection: 'row', justifyContent: 'space-around',
    backgroundColor: '#0F172A', borderRadius: 14, padding: 16, marginBottom: 20,
  },
  requestMetaItem: { alignItems: 'center', gap: 4 },
  requestMetaVal: { color: '#fff', fontSize: 16, fontWeight: '700' },
  requestMetaKey: { color: '#475569', fontSize: 11 },
  requestBtns: { flexDirection: 'row', gap: 12 },
  declineBtn: {
    flex: 1, backgroundColor: '#0F172A', paddingVertical: 16,
    borderRadius: 14, alignItems: 'center',
    borderWidth: 1, borderColor: '#334155',
  },
  declineBtnText: { color: '#F87171', fontSize: 16, fontWeight: '700' },
  acceptBtn: {
    flex: 2, backgroundColor: '#F97316',
    paddingVertical: 16, borderRadius: 14, alignItems: 'center',
  },
  acceptBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
})