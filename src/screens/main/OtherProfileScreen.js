import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Image, TouchableOpacity,
  ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { db, doc, getDoc, collection, query, where, getDocs, orderBy, limit, getInitial, timeAgo } from '../../services/firebase';
import { sendConnectionRequest, getConnectionStatus, upgradeFriendship } from '../../services/social';
import { useAuth } from '../../context/AuthContext';
import { Colors } from '../../theme/colors';

export default function OtherProfileScreen({ route, navigation }) {
  const { userId } = route.params;
  const { user } = useAuth();
  const [profile, setProfile]         = useState(null);
  const [posts, setPosts]             = useState([]);
  const [connection, setConnection]   = useState(null); // null | { id, status }
  const [loading, setLoading]         = useState(true);
  const [connecting, setConnecting]   = useState(false);

  useEffect(() => { loadAll(); }, [userId]);

  const loadAll = async () => {
    setLoading(true);
    const [snapUser, connStatus, postsSnap] = await Promise.all([
      getDoc(doc(db, 'users', userId)),
      getConnectionStatus(user.uid, userId),
      getDocs(query(collection(db, 'feedPosts'), where('userId', '==', userId), orderBy('createdAt', 'desc'), limit(6))),
    ]);
    if (snapUser.exists()) setProfile({ id: snapUser.id, ...snapUser.data() });
    setConnection(connStatus);
    setPosts(postsSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
    setLoading(false);
  };

  const handleConnect = async () => {
    if (connecting) return;
    setConnecting(true);
    const res = await sendConnectionRequest(user.uid, userId);
    if (res.success) {
      setConnection({ status: 'pending' });
      Alert.alert('✓ Request Sent', `You sent a connection request to ${profile?.name}.`);
    } else {
      Alert.alert('Note', res.error);
    }
    setConnecting(false);
  };

  const handleUpgrade = () => {
    Alert.alert(`Add ${profile?.name} as Friend?`, '', [
      { text: 'Cancel', style: 'cancel' },
      { text: '⭐ Upgrade', onPress: async () => { await upgradeFriendship(connection.id); setConnection((c) => ({ ...c, status: 'friend' })); } },
    ]);
  };

  const renderConnectionBtn = () => {
    if (userId === user.uid) return null;
    const status = connection?.status;
    if (status === 'pending')   return <View style={styles.pendingBadge}><Text style={styles.pendingTxt}>⏳ Pending</Text></View>;
    if (status === 'associate') return <TouchableOpacity style={styles.upgBtn} onPress={handleUpgrade}><Text style={styles.upgTxt}>⭐ Upgrade to Friend</Text></TouchableOpacity>;
    if (status === 'friend')    return <View style={styles.friendBadge}><Text style={styles.friendTxt}>⭐ Friend</Text></View>;
    return (
      <TouchableOpacity style={styles.connectBtn} onPress={handleConnect} disabled={connecting}>
        {connecting ? <ActivityIndicator size="small" color="#fff" /> : <><Ionicons name="person-add-outline" size={16} color="#fff" /><Text style={styles.connectTxt}>Connect</Text></>}
      </TouchableOpacity>
    );
  };

  const renderMsgBtn = () => {
    if (userId === user.uid || !['associate','friend'].includes(connection?.status)) return null;
    return (
      <TouchableOpacity style={styles.msgBtn} onPress={() => navigation.navigate('Chat')}>
        <Ionicons name="chatbubble-outline" size={16} color={Colors.accent} />
        <Text style={styles.msgTxt}>Message</Text>
      </TouchableOpacity>
    );
  };

  if (loading) return <View style={styles.loadWrap}><ActivityIndicator size="large" color={Colors.accent} /></View>;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}><Ionicons name="arrow-back" size={24} color={Colors.dark} /></TouchableOpacity>
        <Text style={styles.headerTitle}>@{profile?.username || 'student'}</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <View style={styles.topRow}>
            <View style={styles.avatar}>
              {profile?.avatar
                ? <Image source={{ uri: profile.avatar }} style={styles.avatarImg} />
                : <Text style={styles.avatarTxt}>{getInitial(profile?.name || '?')}</Text>
              }
            </View>
            <View style={{ flex: 1, marginLeft: 16 }}>
              <Text style={styles.name}>{profile?.name}</Text>
              <Text style={styles.username}>@{profile?.username}</Text>
              <Text style={styles.studentId}>🎓 {profile?.studentId}</Text>
            </View>
          </View>

          {profile?.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}
          {profile?.location ? (
            <View style={styles.locationRow}>
              <Ionicons name="location-outline" size={14} color={Colors.grey500} />
              <Text style={styles.locationTxt}>{profile.location}</Text>
            </View>
          ) : null}

          <View style={styles.actionRow}>
            {renderConnectionBtn()}
            {renderMsgBtn()}
          </View>
        </View>

        {/* Recent posts */}
        {posts.length > 0 && (
          <View style={styles.postsSection}>
            <Text style={styles.sectionLabel}>RECENT POSTS</Text>
            {posts.map((p) => (
              <TouchableOpacity key={p.id} style={styles.postCard} onPress={() => navigation.navigate('PostDetail', { post: p })}>
                <Text style={styles.postContent} numberOfLines={3}>{p.content}</Text>
                <Text style={styles.postMeta}>{timeAgo(p.createdAt)} · ❤️ {p.likes?.length || 0}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container:    { flex: 1, backgroundColor: Colors.grey50 },
  loadWrap:     { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: Colors.grey100 },
  headerTitle:  { fontSize: 16, fontFamily: 'Inter-Bold', color: Colors.dark },
  scroll:       { padding: 16, gap: 16 },
  card:         { backgroundColor: '#fff', borderRadius: 20, padding: 20, borderWidth: 1, borderColor: Colors.grey100 },
  topRow:       { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  avatar:       { width: 72, height: 72, borderRadius: 36, backgroundColor: Colors.accent, alignItems: 'center', justifyContent: 'center' },
  avatarImg:    { width: 72, height: 72, borderRadius: 36 },
  avatarTxt:    { color: '#fff', fontSize: 28, fontFamily: 'Inter-Bold' },
  name:         { fontSize: 18, fontFamily: 'Inter-Bold', color: Colors.dark },
  username:     { fontSize: 13, fontFamily: 'Inter-Medium', color: Colors.grey500, marginTop: 2 },
  studentId:    { fontSize: 12, fontFamily: 'Inter-Medium', color: Colors.grey400, marginTop: 4 },
  bio:          { fontSize: 14, fontFamily: 'Inter-Regular', color: Colors.dark, lineHeight: 22, marginBottom: 12 },
  locationRow:  { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 16 },
  locationTxt:  { fontSize: 13, fontFamily: 'Inter-Medium', color: Colors.grey500 },
  actionRow:    { flexDirection: 'row', gap: 12, marginTop: 4 },
  connectBtn:   { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: Colors.accent, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 999 },
  connectTxt:   { color: '#fff', fontFamily: 'Inter-Bold', fontSize: 14 },
  pendingBadge: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, backgroundColor: Colors.grey100 },
  pendingTxt:   { color: Colors.grey500, fontFamily: 'Inter-SemiBold', fontSize: 13 },
  friendBadge:  { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, backgroundColor: '#FFF8DC', borderWidth: 1, borderColor: '#FFD700' },
  friendTxt:    { color: '#B8860B', fontFamily: 'Inter-Bold', fontSize: 13 },
  upgBtn:       { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, backgroundColor: '#FFF8DC', borderWidth: 1, borderColor: '#FFD700' },
  upgTxt:       { color: '#B8860B', fontFamily: 'Inter-Bold', fontSize: 13 },
  msgBtn:       { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1.5, borderColor: Colors.accent },
  msgTxt:       { color: Colors.accent, fontFamily: 'Inter-Bold', fontSize: 14 },
  postsSection: {},
  sectionLabel: { fontSize: 11, fontFamily: 'Inter-ExtraBold', color: Colors.grey400, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 10 },
  postCard:     { backgroundColor: '#fff', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: Colors.grey100, marginBottom: 10 },
  postContent:  { fontSize: 14, fontFamily: 'Inter-Regular', color: Colors.dark, lineHeight: 21, marginBottom: 8 },
  postMeta:     { fontSize: 12, fontFamily: 'Inter-Medium', color: Colors.grey400 },
});
