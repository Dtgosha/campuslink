import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Image, TouchableOpacity, Alert, ActivityIndicator, Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  db, collection, addDoc, doc, getDocs, query, where, serverTimestamp, getCatEmoji, formatPrice, timeAgo,
} from '../../services/firebase';
import { reportContent, REPORT_REASONS } from '../../services/moderation';
import { useAuth } from '../../context/AuthContext';
import { Colors } from '../../theme/colors';

const { width } = Dimensions.get('window');

export default function MarketDetailScreen({ route, navigation }) {
  const { item } = route.params;
  const { user } = useAuth();
  const [imgIdx, setImgIdx]     = useState(0);
  const [loading, setLoading]   = useState(false);

  const isMine = item.sellerId === user?.uid;

  const startChat = async () => {
    if (isMine) { Alert.alert("That's your own listing!"); return; }
    setLoading(true);
    try {
      // Find existing conversation
      const snap = await getDocs(
        query(collection(db, 'conversations'), where('participants', 'array-contains', user.uid))
      );
      const existing = snap.docs.find((d) => d.data().participants.includes(item.sellerId));
      let chatId, otherUser;

      if (existing) {
        chatId = existing.id;
      } else {
        const ref = await addDoc(collection(db, 'conversations'), {
          participants: [user.uid, item.sellerId],
          lastMessage: '', lastSender: null,
          lastUpdate: serverTimestamp(), unread: false,
        });
        chatId = ref.id;
      }
      otherUser = { uid: item.sellerId, name: item.sellerName, username: item.sellerUsername || 'seller' };
      navigation.navigate('ChatRoom', { chatId, otherUser });
    } catch (err) {
      console.error('[MarketDetail] startChat:', err);
      Alert.alert('Error', 'Could not start chat.');
    } finally { setLoading(false); }
  };

  const handleReport = () => {
    Alert.alert('Report Listing', 'Why are you reporting this?',
      REPORT_REASONS.map((r) => ({
        text: r,
        onPress: async () => {
          const res = await reportContent({ contentId: item.id, contentType: 'listing', contentCollection: 'marketItems', reason: r, reportedBy: user.uid });
          Alert.alert(res.success ? '✓ Reported' : 'Note', res.success ? 'Thank you, our team will review it.' : res.error);
        },
      })).concat([{ text: 'Cancel', style: 'cancel' }])
    );
  };

  const images = item.images?.length > 0 ? item.images : null;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}><Ionicons name="arrow-back" size={24} color={Colors.dark} /></TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>{item.title}</Text>
        <TouchableOpacity onPress={handleReport}><Ionicons name="flag-outline" size={22} color={Colors.grey400} /></TouchableOpacity>
      </View>

      <ScrollView>
        {/* Image gallery */}
        {images ? (
          <View>
            <Image source={{ uri: images[imgIdx] }} style={styles.mainImage} resizeMode="cover" />
            {images.length > 1 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.thumbRow}>
                {images.map((uri, i) => (
                  <TouchableOpacity key={i} onPress={() => setImgIdx(i)}>
                    <Image source={{ uri }} style={[styles.thumb, imgIdx === i && styles.thumbActive]} />
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>
        ) : (
          <View style={styles.imagePlaceholder}>
            <Text style={{ fontSize: 64 }}>{getCatEmoji(item.category)}</Text>
          </View>
        )}

        <View style={styles.body}>
          <View style={styles.priceRow}>
            <Text style={styles.price}>{item.price > 0 ? formatPrice(item.price, item.currency) : 'Free'}</Text>
            <View style={styles.condBadge}><Text style={styles.condText}>{item.condition}</Text></View>
          </View>

          <Text style={styles.title}>{item.title}</Text>

          <View style={styles.tags}>
            <View style={styles.tag}><Text style={styles.tagTxt}>{getCatEmoji(item.category)} {item.category}</Text></View>
          </View>

          {item.description ? (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>DESCRIPTION</Text>
              <Text style={styles.description}>{item.description}</Text>
            </View>
          ) : null}

          <View style={styles.sellerCard}>
            <View style={styles.sellerAvatar}><Text style={styles.sellerAvatarTxt}>{(item.sellerName || 'S')[0].toUpperCase()}</Text></View>
            <View>
              <Text style={styles.sellerName}>{item.sellerName}</Text>
              <Text style={styles.sellerSub}>@{item.sellerUsername || 'seller'} · {timeAgo(item.createdAt)}</Text>
            </View>
          </View>
        </View>
      </ScrollView>

      {!isMine && (
        <View style={styles.footer}>
          <TouchableOpacity style={styles.chatBtn} onPress={startChat} disabled={loading}>
            {loading
              ? <ActivityIndicator color="#fff" />
              : <><Ionicons name="chatbubble-outline" size={18} color="#fff" /><Text style={styles.chatBtnTxt}>Message Seller</Text></>
            }
          </TouchableOpacity>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container:  { flex: 1, backgroundColor: '#fff' },
  header:     { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Colors.grey100 },
  headerTitle: { flex: 1, fontSize: 16, fontFamily: 'Inter-Black', color: Colors.dark, marginHorizontal: 12 },
  mainImage:  { width: '100%', height: 280 },
  thumbRow:   { paddingHorizontal: 12, paddingVertical: 10, backgroundColor: Colors.grey50 },
  thumb:      { width: 60, height: 60, borderRadius: 8, marginRight: 8, borderWidth: 2, borderColor: 'transparent', opacity: 0.7 },
  thumbActive: { borderColor: Colors.accent, opacity: 1 },
  imagePlaceholder: { width: '100%', height: 200, backgroundColor: Colors.grey100, alignItems: 'center', justifyContent: 'center' },
  body:       { padding: 20 },
  priceRow:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  price:      { fontSize: 28, fontFamily: 'Inter-Black', color: Colors.accent },
  condBadge:  { backgroundColor: Colors.accentPale, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  condText:   { fontSize: 12, fontFamily: 'Inter-Bold', color: Colors.accent },
  title:      { fontSize: 20, fontFamily: 'Inter-Bold', color: Colors.dark, marginBottom: 12 },
  tags:       { flexDirection: 'row', marginBottom: 16 },
  tag:        { backgroundColor: Colors.grey100, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  tagTxt:     { fontSize: 13, fontFamily: 'Inter-SemiBold', color: Colors.grey600 },
  section:    { marginBottom: 20 },
  sectionLabel: { fontSize: 11, fontFamily: 'Inter-ExtraBold', color: Colors.grey400, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 8 },
  description: { fontSize: 15, fontFamily: 'Inter-Regular', color: Colors.dark, lineHeight: 24 },
  sellerCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: Colors.grey50, padding: 16, borderRadius: 16 },
  sellerAvatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.accent, alignItems: 'center', justifyContent: 'center' },
  sellerAvatarTxt: { color: '#fff', fontSize: 18, fontFamily: 'Inter-Bold' },
  sellerName: { fontSize: 15, fontFamily: 'Inter-Bold', color: Colors.dark },
  sellerSub:  { fontSize: 12, fontFamily: 'Inter-Medium', color: Colors.grey400 },
  footer:     { padding: 16, borderTopWidth: 1, borderTopColor: Colors.grey100 },
  chatBtn:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: Colors.accent, borderRadius: 14, paddingVertical: 16 },
  chatBtnTxt: { color: '#fff', fontFamily: 'Inter-Bold', fontSize: 16 },
});
