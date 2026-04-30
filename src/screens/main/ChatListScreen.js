import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { db, collection, query, where, onSnapshot, getDoc, doc, timeAgo, getInitial } from '../../services/firebase';
import { useAuth } from '../../context/AuthContext';
import { Colors } from '../../theme/colors';

export default function ChatListScreen({ navigation }) {
  const { user } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.uid) return;
    // Use uid consistently — works for both real Firebase users and the dev bypass
    const uid = user.uid;
    const q = query(
      collection(db, 'conversations'),
      where('participants', 'array-contains', uid)
    );

    const unsub = onSnapshot(q, async (snap) => {
      const convs = [];
      for (const d of snap.docs) {
        const cData = { id: d.id, ...d.data() };
        const otherId = cData.participants?.find((p) => p !== uid);
        let otherUser = { name: 'Student', username: 'student', avatar: null };
        if (otherId && otherId !== 'dev_denny') {
          const uSnap = await getDoc(doc(db, 'users', otherId));
          if (uSnap.exists()) otherUser = { uid: otherId, ...uSnap.data() };
        }
        convs.push({ ...cData, otherUser });
      }
      convs.sort((a, b) => (b.lastUpdate?.toMillis?.() || 0) - (a.lastUpdate?.toMillis?.() || 0));
      setConversations(convs);
      setLoading(false);
    }, (err) => { console.error('[ChatList]', err); setLoading(false); });

    return unsub;
  }, [user?.uid]);

  const renderItem = ({ item }) => {
    const uid = user?.uid;
    const isUnread = item.lastSender !== uid && item.unread;
    const pu = item.otherUser;
    return (
      <TouchableOpacity
        style={[styles.row, isUnread && styles.rowUnread]}
        onPress={() => navigation.navigate('ChatRoom', { chatId: item.id, otherUser: pu })}
        activeOpacity={0.75}
      >
        <View style={styles.avatarWrap}>
          {pu?.avatar
            ? <Image source={{ uri: pu.avatar }} style={styles.avatarImg} />
            : <View style={styles.avatar}><Text style={styles.avatarTxt}>{getInitial(pu?.name)}</Text></View>
          }
          {isUnread && <View style={styles.unreadDot} />}
        </View>

        <View style={styles.middle}>
          <Text style={[styles.name, isUnread && styles.nameUnread]}>{pu?.name || 'Student'}</Text>
          <Text style={[styles.preview, isUnread && styles.previewUnread]} numberOfLines={1}>
            {item.lastSender === uid ? '✓ You: ' : ''}{item.lastMessage || 'Tap to start a conversation'}
          </Text>
        </View>

        <Text style={[styles.time, isUnread && { color: Colors.accent, fontFamily: 'Inter-Bold' }]}>
          {timeAgo(item.lastUpdate)}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Messages</Text>
        <View style={styles.headerRight}>
          {conversations.filter((c) => c.lastSender !== user?.uid && c.unread).length > 0 && (
            <View style={styles.unreadCountBadge}>
              <Text style={styles.unreadCountTxt}>
                {conversations.filter((c) => c.lastSender !== user?.uid && c.unread).length}
              </Text>
            </View>
          )}
        </View>
      </View>

      {loading
        ? <ActivityIndicator size="large" color={Colors.accent} style={{ marginTop: 40 }} />
        : <FlatList
            data={conversations}
            keyExtractor={(i) => i.id}
            renderItem={renderItem}
            contentContainerStyle={{ flexGrow: 1 }}
            ListEmptyComponent={
              <View style={styles.empty}>
                <Ionicons name="chatbubbles-outline" size={64} color={Colors.grey200} />
                <Text style={styles.emptyTitle}>No messages yet</Text>
                <Text style={styles.emptySub}>Connect with classmates or send a message from the Market.</Text>
              </View>
            }
          />
      }
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container:        { flex: 1, backgroundColor: '#fff' },
  header:           { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: Colors.grey100 },
  headerTitle:      { fontSize: 24, fontFamily: 'Inter-Black', color: Colors.dark },
  headerRight:      { flexDirection: 'row', gap: 8 },
  unreadCountBadge: { backgroundColor: Colors.accent, minWidth: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  unreadCountTxt:   { color: '#fff', fontSize: 12, fontFamily: 'Inter-Black' },
  row:              { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: Colors.grey50 },
  rowUnread:        { backgroundColor: Colors.accentPale },
  avatarWrap:       { position: 'relative', marginRight: 14 },
  avatar:           { width: 52, height: 52, borderRadius: 26, backgroundColor: Colors.accent, alignItems: 'center', justifyContent: 'center' },
  avatarImg:        { width: 52, height: 52, borderRadius: 26 },
  avatarTxt:        { color: '#fff', fontSize: 20, fontFamily: 'Inter-Bold' },
  unreadDot:        { position: 'absolute', bottom: 2, right: 0, width: 12, height: 12, borderRadius: 6, backgroundColor: Colors.accent, borderWidth: 2, borderColor: '#fff' },
  middle:           { flex: 1 },
  name:             { fontSize: 16, fontFamily: 'Inter-Bold', color: Colors.dark, marginBottom: 3 },
  nameUnread:       { color: Colors.accent },
  preview:          { fontSize: 13, fontFamily: 'Inter-Medium', color: Colors.grey500 },
  previewUnread:    { fontFamily: 'Inter-SemiBold', color: Colors.dark },
  time:             { fontSize: 11, color: Colors.grey400, fontFamily: 'Inter-Medium', marginLeft: 10 },
  empty:            { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40, gap: 12 },
  emptyTitle:       { fontSize: 18, fontFamily: 'Inter-Bold', color: Colors.dark },
  emptySub:         { fontSize: 14, fontFamily: 'Inter-Medium', color: Colors.grey400, textAlign: 'center', lineHeight: 22 },
});
