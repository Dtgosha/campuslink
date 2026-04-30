import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, Image, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { db, doc, getDoc, getInitial } from '../../services/firebase';
import {
  getMyConnections, getPendingRequests, respondToRequest, upgradeFriendship,
} from '../../services/social';
import { useAuth } from '../../context/AuthContext';
import { Colors } from '../../theme/colors';

export default function ConnectionsScreen({ navigation }) {
  const { user } = useAuth();
  const [tab, setTab]             = useState('associates');
  const [data, setData]           = useState([]);
  const [pending, setPending]     = useState([]);
  const [loading, setLoading]     = useState(true);
  const [profiles, setProfiles]   = useState({}); // uid → profile

  useEffect(() => { loadData(); }, [tab]);

  const loadData = async () => {
    setLoading(true);
    const [connections, requests] = await Promise.all([
      getMyConnections(user.uid, tab),
      getPendingRequests(user.uid),
    ]);
    setPending(requests);
    // Fetch profiles for each connection
    const uids = connections.map((c) => c.users.find((u) => u !== user.uid)).filter(Boolean);
    const profileMap = { ...profiles };
    await Promise.all(uids.map(async (uid) => {
      if (!profileMap[uid]) {
        const snap = await getDoc(doc(db, 'users', uid));
        if (snap.exists()) profileMap[uid] = snap.data();
      }
    }));
    setProfiles(profileMap);
    setData(connections);
    setLoading(false);
  };

  const handleRespond = async (connId, accept) => {
    await respondToRequest(connId, accept);
    setPending((prev) => prev.filter((p) => p.id !== connId));
    if (accept) loadData();
  };

  const handleUpgrade = (connId, otherName) => {
    Alert.alert(`Add ${otherName} as Friend?`, 'Friends see each other in a priority feed view.', [
      { text: 'Cancel', style: 'cancel' },
      { text: '⭐ Yes, upgrade', onPress: () => upgradeFriendship(connId).then(loadData) },
    ]);
  };

  const renderPending = ({ item }) => {
    const otherUid = item.users.find((u) => u !== user.uid);
    const profile  = profiles[otherUid] || {};
    return (
      <View style={styles.pendingCard}>
        <View style={styles.avatar}><Text style={styles.avatarTxt}>{getInitial(profile.name || '?')}</Text></View>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.name}>{profile.name || 'Student'}</Text>
          <Text style={styles.username}>@{profile.username || 'student'}</Text>
        </View>
        <View style={styles.pendingBtns}>
          <TouchableOpacity style={styles.acceptBtn} onPress={() => handleRespond(item.id, true)}>
            <Text style={styles.acceptTxt}>Accept</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.declineBtn} onPress={() => handleRespond(item.id, false)}>
            <Ionicons name="close" size={18} color={Colors.grey500} />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderConnection = ({ item }) => {
    const otherUid = item.users.find((u) => u !== user.uid);
    const profile  = profiles[otherUid] || {};
    const isFriend = item.status === 'friend';
    return (
      <View style={styles.connCard}>
        <TouchableOpacity style={styles.connLeft} onPress={() => navigation.navigate('OtherProfile', { userId: otherUid })}>
          <View style={[styles.avatar, isFriend && styles.friendAvatar]}>
            {profile.avatar
              ? <Image source={{ uri: profile.avatar }} style={styles.avatarImg} />
              : <Text style={styles.avatarTxt}>{getInitial(profile.name || '?')}</Text>
            }
          </View>
          <View style={{ marginLeft: 12 }}>
            <View style={styles.nameRow}>
              <Text style={styles.name}>{profile.name || 'Student'}</Text>
              {isFriend && <Text style={styles.friendStar}>⭐</Text>}
            </View>
            <Text style={styles.username}>@{profile.username || 'student'}</Text>
          </View>
        </TouchableOpacity>
        <View style={styles.connActions}>
          {!isFriend && (
            <TouchableOpacity style={styles.upgradeBtn} onPress={() => handleUpgrade(item.id, profile.name)}>
              <Text style={styles.upgradeTxt}>⭐ Friend</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.msgBtn} onPress={() => navigation.navigate('Chat')}>
            <Ionicons name="chatbubble-outline" size={16} color={Colors.accent} />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}><Ionicons name="arrow-back" size={24} color={Colors.dark} /></TouchableOpacity>
        <Text style={styles.headerTitle}>My Network</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.tabs}>
        {[{ id: 'associates', label: '🤝 Associates' }, { id: 'friend', label: '⭐ Friends' }].map((t) => (
          <TouchableOpacity key={t.id} style={[styles.tab, tab === t.id && styles.tabActive]} onPress={() => setTab(t.id)}>
            <Text style={[styles.tabTxt, tab === t.id && styles.tabTxtActive]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading
        ? <ActivityIndicator size="large" color={Colors.accent} style={{ marginTop: 40 }} />
        : <FlatList
            data={data}
            keyExtractor={(i) => i.id}
            renderItem={renderConnection}
            contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}
            ListHeaderComponent={
              pending.length > 0 ? (
                <View style={styles.pendingSection}>
                  <Text style={styles.sectionLabel}>PENDING REQUESTS ({pending.length})</Text>
                  {pending.map((item) => <View key={item.id}>{renderPending({ item })}</View>)}
                </View>
              ) : null
            }
            ListEmptyComponent={
              <View style={styles.empty}>
                <Text style={styles.emptyIcon}>{tab === 'friend' ? '⭐' : '🤝'}</Text>
                <Text style={styles.emptyTxt}>No {tab === 'friend' ? 'friends' : 'associates'} yet.</Text>
                <Text style={styles.emptyHint}>Connect with others from the Feed or their profiles.</Text>
              </View>
            }
          />
      }
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container:    { flex: 1, backgroundColor: Colors.grey50 },
  header:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: Colors.grey100 },
  headerTitle:  { fontSize: 18, fontFamily: 'Inter-Black', color: Colors.dark },
  tabs:         { flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: Colors.grey100 },
  tab:          { flex: 1, paddingVertical: 14, alignItems: 'center' },
  tabActive:    { borderBottomWidth: 2.5, borderBottomColor: Colors.accent },
  tabTxt:       { fontFamily: 'Inter-SemiBold', fontSize: 14, color: Colors.grey500 },
  tabTxtActive: { color: Colors.accent, fontFamily: 'Inter-Bold' },
  sectionLabel: { fontSize: 11, fontFamily: 'Inter-ExtraBold', color: Colors.grey400, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 10 },
  pendingSection: { marginBottom: 20 },
  pendingCard:  { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.accentPale, padding: 14, borderRadius: 16, marginBottom: 10, borderWidth: 1, borderColor: Colors.accent + '33' },
  pendingBtns:  { flexDirection: 'row', alignItems: 'center', gap: 8 },
  acceptBtn:    { backgroundColor: Colors.accent, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999 },
  acceptTxt:    { color: '#fff', fontFamily: 'Inter-Bold', fontSize: 13 },
  declineBtn:   { padding: 6 },
  connCard:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#fff', padding: 14, borderRadius: 16, borderWidth: 1, borderColor: Colors.grey100 },
  connLeft:     { flexDirection: 'row', alignItems: 'center', flex: 1 },
  connActions:  { flexDirection: 'row', alignItems: 'center', gap: 8 },
  avatar:       { width: 48, height: 48, borderRadius: 24, backgroundColor: Colors.accent, alignItems: 'center', justifyContent: 'center' },
  friendAvatar: { borderWidth: 2.5, borderColor: '#FFD700' },
  avatarImg:    { width: 48, height: 48, borderRadius: 24 },
  avatarTxt:    { color: '#fff', fontFamily: 'Inter-Bold', fontSize: 18 },
  nameRow:      { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name:         { fontSize: 15, fontFamily: 'Inter-Bold', color: Colors.dark },
  friendStar:   { fontSize: 14 },
  username:     { fontSize: 12, fontFamily: 'Inter-Medium', color: Colors.grey400, marginTop: 2 },
  upgradeBtn:   { backgroundColor: '#FFF8DC', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: '#FFD700' },
  upgradeTxt:   { fontSize: 12, fontFamily: 'Inter-Bold', color: '#B8860B' },
  msgBtn:       { padding: 8 },
  empty:        { alignItems: 'center', paddingTop: 60 },
  emptyIcon:    { fontSize: 48, marginBottom: 12 },
  emptyTxt:     { fontSize: 15, fontFamily: 'Inter-SemiBold', color: Colors.grey500, marginBottom: 6 },
  emptyHint:    { fontSize: 13, fontFamily: 'Inter-Medium', color: Colors.grey400, textAlign: 'center' },
});
