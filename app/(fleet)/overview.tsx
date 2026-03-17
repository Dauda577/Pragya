import { useState } from 'react'
import {
  View, Text, StyleSheet, TouchableOpacity,
  SafeAreaView, ScrollView, Switch, Platform
} from 'react-native'
import { useRouter } from 'expo-router'
import { supabase } from '../../lib/supabase'

type Tab = 'overview' | 'drivers' | 'fares'

const DRIVERS = [
  { id: '1', name: 'Kofi Mensah',   plate: 'AS 3421-22', status: 'online',  trips: 5, earned: 'GH₵ 35', rating: '4.8' },
  { id: '2', name: 'Yaw Boateng',   plate: 'AS 1102-21', status: 'on_trip', trips: 3, earned: 'GH₵ 21', rating: '4.6' },
  { id: '3', name: 'Akosua Frimpong', plate: 'AS 8843-23', status: 'offline', trips: 0, earned: 'GH₵ 0',  rating: '4.9' },
  { id: '4', name: 'Kwame Asante',  plate: 'AS 5567-22', status: 'online',  trips: 4, earned: 'GH₵ 28', rating: '4.7' },
]

const FARE_ZONES = [
  { id: '1', zone: 'Kejetia – Adum',        base: 'GH₵ 3', perKm: 'GH₵ 1.5', active: true  },
  { id: '2', zone: 'Adum – KNUST',           base: 'GH₵ 5', perKm: 'GH₵ 2.0', active: true  },
  { id: '3', zone: 'Suame – Manhyia',        base: 'GH₵ 4', perKm: 'GH₵ 1.8', active: true  },
  { id: '4', zone: 'Airport – City Centre',  base: 'GH₵ 8', perKm: 'GH₵ 2.5', active: false },
]

const WEEKLY = [
  { day: 'Mon', trips: 18, earned: 112 },
  { day: 'Tue', trips: 24, earned: 168 },
  { day: 'Wed', trips: 20, earned: 140 },
  { day: 'Thu', trips: 28, earned: 196 },
  { day: 'Fri', trips: 35, earned: 245 },
  { day: 'Sat', trips: 40, earned: 280 },
  { day: 'Sun', trips: 15, earned: 105 },
]

const MAX_EARNED = Math.max(...WEEKLY.map((w) => w.earned))

const STATUS_COLOR: Record<string, string> = {
  online:  '#4ade80',
  on_trip: '#F97316',
  offline: '#475569',
}
const STATUS_LABEL: Record<string, string> = {
  online:  '● Online',
  on_trip: '● On trip',
  offline: '○ Offline',
}

export default function FleetOverview() {
  const router = useRouter()
  const [tab, setTab] = useState<Tab>('overview')
  const [fareZones, setFareZones] = useState(FARE_ZONES)

  const toggleZone = (id: string) => {
    setFareZones((zones) =>
      zones.map((z) => z.id === id ? { ...z, active: !z.active } : z)
    )
  }

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    router.replace('/(auth)/login')
  }

  const onlineCount  = DRIVERS.filter((d) => d.status === 'online').length
  const onTripCount  = DRIVERS.filter((d) => d.status === 'on_trip').length
  const totalEarned  = WEEKLY.reduce((s, w) => s + w.earned, 0)
  const totalTrips   = WEEKLY.reduce((s, w) => s + w.trips, 0)

  return (
    <SafeAreaView style={styles.safe}>

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Fleet dashboard</Text>
          <Text style={styles.name}>Pragya Fleet Co. 🏢</Text>
        </View>
        <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}>
          <Text style={styles.signOutText}>Sign out</Text>
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        {(['overview', 'drivers', 'fares'] as Tab[]).map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.tab, tab === t && styles.tabActive]}
            onPress={() => setTab(t)}
          >
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} style={styles.scroll}>

        {/* ── OVERVIEW TAB ── */}
        {tab === 'overview' && (
          <View style={styles.tabContent}>

            {/* KPI cards */}
            <View style={styles.kpiRow}>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiEmoji}>🛺</Text>
                <Text style={styles.kpiVal}>{DRIVERS.length}</Text>
                <Text style={styles.kpiLabel}>Total drivers</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiEmoji}>🟢</Text>
                <Text style={styles.kpiVal}>{onlineCount}</Text>
                <Text style={styles.kpiLabel}>Online</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiEmoji}>🚀</Text>
                <Text style={styles.kpiVal}>{onTripCount}</Text>
                <Text style={styles.kpiLabel}>On trip</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiEmoji}>💰</Text>
                <Text style={styles.kpiVal}>GH₵{totalEarned}</Text>
                <Text style={styles.kpiLabel}>This week</Text>
              </View>
            </View>

            {/* Weekly chart */}
            <View style={styles.chartCard}>
              <Text style={styles.chartTitle}>Weekly earnings</Text>
              <Text style={styles.chartSub}>GH₵ {totalEarned} · {totalTrips} trips</Text>
              <View style={styles.chart}>
                {WEEKLY.map((w) => (
                  <View key={w.day} style={styles.barCol}>
                    <Text style={styles.barVal}>
                      {w.earned >= 200 ? `₵${w.earned}` : ''}
                    </Text>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.barFill,
                          { height: `${(w.earned / MAX_EARNED) * 100}%` },
                        ]}
                      />
                    </View>
                    <Text style={styles.barLabel}>{w.day}</Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Top driver */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Top driver today</Text>
            </View>
            <View style={styles.topDriverCard}>
              <View style={styles.driverAvatar}>
                <Text style={styles.driverAvatarText}>K</Text>
              </View>
              <View style={styles.driverInfo}>
                <Text style={styles.driverName}>Kofi Mensah</Text>
                <Text style={styles.driverMeta}>⭐ 4.8 · AS 3421-22</Text>
              </View>
              <View style={styles.driverStats}>
                <Text style={styles.driverEarned}>GH₵ 35</Text>
                <Text style={styles.driverTrips}>5 trips</Text>
              </View>
            </View>

          </View>
        )}

        {/* ── DRIVERS TAB ── */}
        {tab === 'drivers' && (
          <View style={styles.tabContent}>
            <Text style={styles.sectionTitle}>All drivers ({DRIVERS.length})</Text>
            {DRIVERS.map((driver) => (
              <View key={driver.id} style={styles.driverCard}>
                <View style={[styles.driverAvatar, { backgroundColor: '#1E3A5F' }]}>
                  <Text style={styles.driverAvatarText}>
                    {driver.name.charAt(0)}
                  </Text>
                </View>
                <View style={styles.driverInfo}>
                  <Text style={styles.driverName}>{driver.name}</Text>
                  <Text style={styles.driverMeta}>⭐ {driver.rating} · {driver.plate}</Text>
                  <Text style={[styles.driverStatus, { color: STATUS_COLOR[driver.status] }]}>
                    {STATUS_LABEL[driver.status]}
                  </Text>
                </View>
                <View style={styles.driverStats}>
                  <Text style={styles.driverEarned}>{driver.earned}</Text>
                  <Text style={styles.driverTrips}>{driver.trips} trips</Text>
                </View>
              </View>
            ))}

            <TouchableOpacity style={styles.addDriverBtn}>
              <Text style={styles.addDriverText}>+ Add new driver</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ── FARES TAB ── */}
        {tab === 'fares' && (
          <View style={styles.tabContent}>
            <Text style={styles.sectionTitle}>Fare zones</Text>
            <Text style={styles.sectionSub}>
              Toggle zones on/off and set base fares per route
            </Text>

            {fareZones.map((zone) => (
              <View key={zone.id} style={[styles.fareCard, !zone.active && styles.fareCardOff]}>
                <View style={styles.fareTop}>
                  <Text style={[styles.fareZone, !zone.active && styles.fareZoneOff]}>
                    {zone.zone}
                  </Text>
                  <Switch
                    value={zone.active}
                    onValueChange={() => toggleZone(zone.id)}
                    trackColor={{ false: '#334155', true: '#F97316' }}
                    thumbColor={zone.active ? '#fff' : '#94A3B8'}
                  />
                </View>
                <View style={styles.fareDetails}>
                  <View style={styles.fareDetail}>
                    <Text style={styles.fareDetailKey}>Base fare</Text>
                    <Text style={[styles.fareDetailVal, !zone.active && styles.fareDetailValOff]}>
                      {zone.base}
                    </Text>
                  </View>
                  <View style={styles.fareDetail}>
                    <Text style={styles.fareDetailKey}>Per km</Text>
                    <Text style={[styles.fareDetailVal, !zone.active && styles.fareDetailValOff]}>
                      {zone.perKm}
                    </Text>
                  </View>
                  <TouchableOpacity style={styles.editBtn}>
                    <Text style={styles.editBtnText}>Edit</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}

            <TouchableOpacity style={styles.addZoneBtn}>
              <Text style={styles.addZoneBtnText}>+ Add fare zone</Text>
            </TouchableOpacity>
          </View>
        )}

      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0F172A' },
  scroll: { flex: 1 },
  tabContent: { padding: 24, paddingTop: 20 },

  header: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 24, paddingTop: 20, paddingBottom: 12,
  },
  greeting: { color: '#64748B', fontSize: 13 },
  name: { color: '#fff', fontSize: 22, fontWeight: '700', marginTop: 2 },
  signOutBtn: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
  },
  signOutText: { color: '#F87171', fontSize: 13, fontWeight: '600' },

  tabs: {
    flexDirection: 'row',
    paddingHorizontal: 24, gap: 8, marginBottom: 4,
  },
  tab: {
    flex: 1, paddingVertical: 10, borderRadius: 12,
    backgroundColor: '#1E293B', alignItems: 'center',
  },
  tabActive: { backgroundColor: '#F97316' },
  tabText: { color: '#64748B', fontSize: 13, fontWeight: '600' },
  tabTextActive: { color: '#fff' },

  kpiRow: {
    flexDirection: 'row', gap: 10, marginBottom: 20,
  },
  kpiCard: {
    flex: 1, backgroundColor: '#1E293B',
    borderRadius: 14, padding: 12,
    alignItems: 'center', gap: 4,
  },
  kpiEmoji: { fontSize: 20 },
  kpiVal: { color: '#fff', fontSize: 15, fontWeight: '700' },
  kpiLabel: { color: '#64748B', fontSize: 10, textAlign: 'center' },

  chartCard: {
    backgroundColor: '#1E293B',
    borderRadius: 18, padding: 20, marginBottom: 20,
  },
  chartTitle: { color: '#fff', fontSize: 16, fontWeight: '700', marginBottom: 2 },
  chartSub: { color: '#64748B', fontSize: 12, marginBottom: 16 },
  chart: {
    flexDirection: 'row', alignItems: 'flex-end',
    height: 120, gap: 6,
  },
  barCol: { flex: 1, alignItems: 'center', height: '100%', justifyContent: 'flex-end' },
  barVal: { color: '#F97316', fontSize: 8, marginBottom: 2 },
  barTrack: { width: '100%', height: 90, justifyContent: 'flex-end' },
  barFill: {
    width: '100%', backgroundColor: '#F97316',
    borderRadius: 4, minHeight: 4,
  },
  barLabel: { color: '#64748B', fontSize: 10, marginTop: 4 },

  sectionHeader: { marginBottom: 12 },
  sectionTitle: {
    color: '#94A3B8', fontSize: 12, fontWeight: '600',
    textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 4,
  },
  sectionSub: { color: '#475569', fontSize: 12, marginBottom: 16 },

  topDriverCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#1E293B',
    borderRadius: 14, padding: 16, gap: 14,
  },
  driverCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#1E293B',
    borderRadius: 14, padding: 16,
    marginBottom: 10, gap: 14,
  },
  driverAvatar: {
    width: 46, height: 46, borderRadius: 23,
    backgroundColor: '#F97316',
    justifyContent: 'center', alignItems: 'center',
  },
  driverAvatarText: { color: '#fff', fontSize: 18, fontWeight: '700' },
  driverInfo: { flex: 1 },
  driverName: { color: '#fff', fontSize: 15, fontWeight: '700' },
  driverMeta: { color: '#64748B', fontSize: 12, marginTop: 2 },
  driverStatus: { fontSize: 12, marginTop: 4, fontWeight: '600' },
  driverStats: { alignItems: 'flex-end' },
  driverEarned: { color: '#F97316', fontSize: 15, fontWeight: '700' },
  driverTrips: { color: '#64748B', fontSize: 12, marginTop: 2 },

  addDriverBtn: {
    borderWidth: 1.5, borderColor: '#334155',
    borderStyle: 'dashed', borderRadius: 14,
    padding: 16, alignItems: 'center', marginTop: 4,
  },
  addDriverText: { color: '#F97316', fontSize: 14, fontWeight: '600' },

  fareCard: {
    backgroundColor: '#1E293B',
    borderRadius: 14, padding: 16,
    marginBottom: 12,
    borderWidth: 1.5, borderColor: '#1E293B',
  },
  fareCardOff: { opacity: 0.5 },
  fareTop: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 12,
  },
  fareZone: { color: '#fff', fontSize: 15, fontWeight: '700', flex: 1 },
  fareZoneOff: { color: '#475569' },
  fareDetails: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  fareDetail: { flex: 1 },
  fareDetailKey: { color: '#475569', fontSize: 11, marginBottom: 2 },
  fareDetailVal: { color: '#F97316', fontSize: 14, fontWeight: '700' },
  fareDetailValOff: { color: '#475569' },
  editBtn: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8,
  },
  editBtnText: { color: '#94A3B8', fontSize: 13, fontWeight: '600' },

  addZoneBtn: {
    borderWidth: 1.5, borderColor: '#334155',
    borderStyle: 'dashed', borderRadius: 14,
    padding: 16, alignItems: 'center', marginTop: 4,
  },
  addZoneBtnText: { color: '#F97316', fontSize: 14, fontWeight: '600' },
})
