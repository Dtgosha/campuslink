import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, Image, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { db, collection, query, orderBy, onSnapshot } from '../../services/firebase';
import { Colors } from '../../theme/colors';

const TABS = [
  { id: 'all', label: '🏠 All' },
  { id: 'event', label: '🎉 Events' },
  { id: 'academic', label: '📘 Academic' },
  { id: 'news', label: '📰 News' },
  { id: 'church', label: '⛪ Church' },
];

export default function HomeScreen() {
  const [activeTab, setActiveTab] = useState('all');
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, 'announcements'), orderBy('createdAtTs', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setAnnouncements(data);
      setLoading(false);
    });
    return unsub;
  }, []);

  const filteredData = activeTab === 'all' ? announcements : announcements.filter(a => a.type === activeTab);

  const getCountdown = (eventDateStr) => {
    if (!eventDateStr) return null;
    const diff = new Date(eventDateStr) - new Date();
    if (diff <= 0) return null;
    const days = Math.floor(diff / 86400000);
    const hrs = Math.floor((diff % 86400000) / 3600000);
    if (days > 0) return `${days}d ${hrs}h away`;
    const mins = Math.floor((diff % 3600000) / 60000);
    return hrs > 0 ? `${hrs}h ${mins}m away` : `${mins}m away`;
  };

  const renderItem = ({ item }) => {
    const countdown = getCountdown(item.eventDate);
    return (
      <View style={styles.card}>
        {item.image && (
          <Image source={{ uri: item.image }} style={styles.cardImage} resizeMode="cover" />
        )}
        {item.pinned && <View style={styles.pinBadge}><Text style={styles.pinText}>📌 PINNED</Text></View>}
        <View style={styles.cardBody}>
          <Text style={styles.cardTitle}>{item.title}</Text>
          <Text style={styles.cardText} numberOfLines={3}>{item.body}</Text>
          
          {countdown && (
            <View style={styles.countdownBadge}>
              <Text style={styles.countdownText}>⏱ {countdown}</Text>
            </View>
          )}
          
          <View style={styles.meta}>
            <Text style={styles.metaAuthor}>{item.author}</Text>
            {item.eventDate && (
              <Text style={styles.metaDate}>📅 {new Date(item.eventDate).toLocaleDateString()}</Text>
            )}
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Image source={require('../../../assets/icon.png')} style={styles.headerLogo} />
        <View>
          <Text style={styles.brandTitle}>CampusLink</Text>
          <Text style={styles.brandSub}>NUST • Zimbabwe</Text>
        </View>
      </View>

      <View style={styles.tabsWrap}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={TABS}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.tab, activeTab === item.id && styles.tabActive]}
              onPress={() => setActiveTab(item.id)}
            >
              <Text style={[styles.tabText, activeTab === item.id && styles.tabTextActive]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          )}
          contentContainerStyle={styles.tabsContent}
        />
      </View>

      <Text style={styles.sectionHeader}>
        {activeTab === 'all' ? 'Latest Announcements' : `${TABS.find(t=>t.id===activeTab)?.label.substring(2)} Updates`}
      </Text>

      {loading ? (
        <ActivityIndicator size="large" color={Colors.accent} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={filteredData}
          keyExtractor={item => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyIcon}>📢</Text>
              <Text style={styles.emptyText}>No announcements here yet.</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.grey50 },
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1, borderBottomColor: Colors.grey100,
  },
  headerLogo: { width: 40, height: 40, borderRadius: 8, marginRight: 12 },
  brandTitle: { fontSize: 18, fontFamily: 'Inter-Black', color: Colors.primary },
  brandSub: { fontSize: 12, fontFamily: 'Inter-Medium', color: Colors.grey400 },
  tabsWrap: { backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: Colors.grey100 },
  tabsContent: { paddingHorizontal: 12, paddingVertical: 10, gap: 8 },
  tab: { 
    paddingHorizontal: 16, paddingVertical: 8, 
    borderRadius: 999, backgroundColor: '#fff',
    borderWidth: 1.5, borderColor: Colors.grey200,
  },
  tabActive: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  tabText: { fontSize: 13, fontFamily: 'Inter-Bold', color: Colors.grey500 },
  tabTextActive: { color: '#fff' },
  sectionHeader: { 
    fontSize: 11, fontFamily: 'Inter-ExtraBold', 
    color: Colors.grey400, textTransform: 'uppercase', 
    letterSpacing: 1.5, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 
  },
  listContent: { padding: 16, paddingBottom: 80, gap: 12 },
  card: { backgroundColor: '#fff', borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: Colors.grey100 },
  cardImage: { width: '100%', height: 180 },
  pinBadge: { position: 'absolute', top: 12, right: 12, backgroundColor: '#F59E0B', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  pinText: { color: '#fff', fontSize: 9, fontFamily: 'Inter-Black' },
  cardBody: { padding: 16 },
  cardTitle: { fontSize: 18, fontFamily: 'Inter-Bold', color: Colors.dark, marginBottom: 8 },
  cardText: { fontSize: 14, fontFamily: 'Inter-Regular', color: Colors.grey600, lineHeight: 22 },
  countdownBadge: { 
    alignSelf: 'flex-start', marginTop: 12, 
    backgroundColor: 'rgba(59, 130, 246, 0.08)',
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999
  },
  countdownText: { fontSize: 11, fontFamily: 'Inter-Bold', color: Colors.accent },
  meta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: Colors.grey50 },
  metaAuthor: { fontSize: 12, fontFamily: 'Inter-Bold', color: Colors.grey500 },
  metaDate: { fontSize: 12, fontFamily: 'Inter-Medium', color: Colors.grey400 },
  empty: { alignItems: 'center', justifyContent: 'center', padding: 40 },
  emptyIcon: { fontSize: 48, marginBottom: 16 },
  emptyText: { fontSize: 14, fontFamily: 'Inter-Medium', color: Colors.grey500 },
});
