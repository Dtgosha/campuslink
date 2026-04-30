import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity,
  ActivityIndicator, Alert, Modal, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  db, collection, query, orderBy, limit, startAfter,
  onSnapshot, getDocs, addDoc, updateDoc, doc,
  arrayUnion, arrayRemove, serverTimestamp, where,
  timeAgo, getInitial,
} from '../../services/firebase';
import { reportContent, REPORT_REASONS } from '../../services/moderation';
import { getNetworkUids } from '../../services/social';
import { useAuth } from '../../context/AuthContext';
import { Colors } from '../../theme/colors';

const PAGE = 15;

// ─── Whisper helpers ──────────────────────────────────────────────────────────
const DAILY_LIMIT = 5;
const W_CATEGORIES = ['Confession', 'Roast', 'Random', 'Campus Tea'];
const EMOJI_AVATARS = ['🦊','🐺','🦁','🐯','🐻','🦝','🐨','🐸','🦔','🦦'];
const ADJECTIVES    = ['Sleepy','Clever','Wild','Calm','Bold','Quiet','Brave','Swift','Happy','Silly'];
const ANIMALS       = ['Hyena','Zebra','Lion','Elephant','Mongoose','Meerkat','Impala','Buffalo','Rhino','Cheetah'];

function getPseudoId(uid) {
  const seed = uid + new Date().toISOString().slice(0, 10);
  let h = 0;
  for (const c of seed) h = ((h * 31) + c.charCodeAt(0)) >>> 0;
  const h2 = ((h * 7 + 13)) >>> 0;
  return {
    name:  `${ADJECTIVES[h % ADJECTIVES.length]}${ANIMALS[h2 % ANIMALS.length]}${(h % 99) + 1}`,
    emoji: EMOJI_AVATARS[(h * 3) % EMOJI_AVATARS.length],
  };
}
// ─────────────────────────────────────────────────────────────────────────────

export default function FeedScreen({ navigation }) {
  const { user } = useAuth();

  // ── Tab ──────────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState('posts'); // 'posts' | 'whispers'

  // ── Posts state ──────────────────────────────────────────────────────────
  const [posts, setPosts]           = useState([]);
  const [pLoading, setPLoading]     = useState(true);
  const [pMore, setPMore]           = useState(false);
  const [pLastDoc, setPLastDoc]     = useState(null);
  const [pHasMore, setPHasMore]     = useState(true);
  const [postText, setPostText]     = useState('');
  const [posting, setPosting]       = useState(false);
  const [networkMode, setNetworkMode] = useState(false);
  const [networkUids, setNetworkUids] = useState([]);

  // ── Whispers state ────────────────────────────────────────────────────────
  const [whispers, setWhispers]         = useState([]);
  const [wLoading, setWLoading]         = useState(false);
  const [wLastDoc, setWLastDoc]         = useState(null);
  const [wHasMore, setWHasMore]         = useState(true);
  const [wMore, setWMore]               = useState(false);
  const [compose, setCompose]           = useState(false);
  const [wText, setWText]               = useState('');
  const [wCategory, setWCategory]       = useState('Random');
  const [wPosting, setWPosting]         = useState(false);
  const [dailyUsed, setDailyUsed]       = useState(0);
  const [wFilter, setWFilter]           = useState('All');

  // ── Load posts ────────────────────────────────────────────────────────────
  useEffect(() => {
    let mounted = true;
    const q = query(collection(db, 'feedPosts'), orderBy('createdAt', 'desc'), limit(PAGE));
    const unsub = onSnapshot(q, (snap) => {
      if (!mounted) return;
      setPosts(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setPLastDoc(snap.docs[snap.docs.length - 1] || null);
      setPHasMore(snap.docs.length === PAGE);
      setPLoading(false);
    }, () => setPLoading(false));
    return () => { mounted = false; unsub(); };
  }, []);

  // ── Load whispers when tab switches ───────────────────────────────────────
  useEffect(() => {
    if (activeTab !== 'whispers') return;
    if (whispers.length > 0) return; // already loaded
    setWLoading(true);
    const q = query(collection(db, 'whispers'), where('flagged', '!=', true), orderBy('flagged'), orderBy('createdAt', 'desc'), limit(PAGE));
    let mounted = true;
    const unsub = onSnapshot(q, (snap) => {
      if (!mounted) return;
      setWhispers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setWLastDoc(snap.docs[snap.docs.length - 1] || null);
      setWHasMore(snap.docs.length === PAGE);
      setWLoading(false);
    }, () => setWLoading(false));
    checkDailyUsage();
    return () => { mounted = false; unsub(); };
  }, [activeTab]);

  const checkDailyUsage = async () => {
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const snap = await getDocs(query(collection(db, 'whispers'), where('authorUid', '==', user.uid), where('createdAtTs', '>=', start.getTime())));
    setDailyUsed(snap.size);
  };

  // ── Network mode ──────────────────────────────────────────────────────────
  const toggleNetworkMode = async () => {
    if (!networkMode && networkUids.length === 0) {
      const uids = await getNetworkUids(user.uid);
      setNetworkUids(uids);
    }
    setNetworkMode(!networkMode);
  };

  // ── Post actions ──────────────────────────────────────────────────────────
  const handlePost = async () => {
    if (!postText.trim()) return;
    setPosting(true);
    try {
      await addDoc(collection(db, 'feedPosts'), {
        userId: user.uid, authorName: user.name, username: user.username,
        avatar: user.avatar || null, content: postText.trim(),
        type: 'General', likes: [], commentCount: 0,
        flagged: false, createdAt: serverTimestamp(),
      });
      setPostText('');
    } catch { Alert.alert('Error', 'Failed to post.'); }
    finally { setPosting(false); }
  };

  const handleLike = async (item) => {
    const isLiked = item.likes?.includes(user.uid);
    await updateDoc(doc(db, 'feedPosts', item.id), {
      likes: isLiked ? arrayRemove(user.uid) : arrayUnion(user.uid),
    }).catch(console.error);
  };

  const loadMorePosts = async () => {
    if (!pHasMore || pMore || !pLastDoc) return;
    setPMore(true);
    const q = query(collection(db, 'feedPosts'), orderBy('createdAt', 'desc'), startAfter(pLastDoc), limit(PAGE));
    const snap = await getDocs(q);
    setPosts((prev) => [...prev, ...snap.docs.map((d) => ({ id: d.id, ...d.data() }))]);
    setPLastDoc(snap.docs[snap.docs.length - 1] || null);
    setPHasMore(snap.docs.length === PAGE);
    setPMore(false);
  };

  const reportPost = (postId) => Alert.alert('Report Post', 'Reason?',
    REPORT_REASONS.map((r) => ({ text: r, onPress: async () => {
      const res = await reportContent({ contentId: postId, contentType: 'post', contentCollection: 'feedPosts', reason: r, reportedBy: user.uid });
      Alert.alert(res.success ? '✓ Reported' : 'Note', res.success ? 'Thank you.' : res.error);
    }})).concat([{ text: 'Cancel', style: 'cancel' }])
  );

  // ── Whisper actions ───────────────────────────────────────────────────────
  const handleWhisperPost = async () => {
    if (dailyUsed >= DAILY_LIMIT) { Alert.alert('Daily limit reached', `${DAILY_LIMIT} Whispers per day.`); return; }
    if (!wText.trim()) return;
    setWPosting(true);
    const { name, emoji } = getPseudoId(user.uid);
    try {
      await addDoc(collection(db, 'whispers'), {
        pseudoName: name, pseudoAvatar: emoji,
        content: wText.trim(), category: wCategory,
        likes: [], flagCount: 0, flagged: false,
        authorUid: user.uid, createdAtTs: Date.now(), createdAt: serverTimestamp(),
      });
      setWText(''); setCompose(false);
      setDailyUsed((n) => n + 1);
    } catch { Alert.alert('Error', 'Could not post.'); }
    finally { setWPosting(false); }
  };

  const likeWhisper = async (item) => {
    const isLiked = item.likes?.includes(user.uid);
    await updateDoc(doc(db, 'whispers', item.id), {
      likes: isLiked ? arrayRemove(user.uid) : arrayUnion(user.uid),
    }).catch(console.error);
  };

  const loadMoreWhispers = async () => {
    if (!wHasMore || wMore || !wLastDoc) return;
    setWMore(true);
    const q = query(collection(db, 'whispers'), where('flagged', '!=', true), orderBy('flagged'), orderBy('createdAt', 'desc'), startAfter(wLastDoc), limit(PAGE));
    const snap = await getDocs(q);
    setWhispers((prev) => [...prev, ...snap.docs.map((d) => ({ id: d.id, ...d.data() }))]);
    setWLastDoc(snap.docs[snap.docs.length - 1] || null);
    setWHasMore(snap.docs.length === PAGE);
    setWMore(false);
  };

  // ── Render post ───────────────────────────────────────────────────────────
  const renderPost = ({ item }) => {
    if (networkMode && networkUids.length > 0 && !networkUids.includes(item.userId) && item.userId !== user.uid) return null;
    const isLiked = item.likes?.includes(user.uid);
    return (
      <TouchableOpacity
        style={styles.post}
        activeOpacity={0.95}
        onPress={() => navigation.navigate('PostDetail', { post: item })}
        onLongPress={() => reportPost(item.id)}
      >
        <View style={styles.postHeader}>
          <TouchableOpacity onPress={() => item.userId !== user.uid && navigation.navigate('OtherProfile', { userId: item.userId })}>
            <View style={styles.avatar}>
              {item.avatar ? <Image source={{ uri: item.avatar }} style={styles.avatarImg} /> : <Text style={styles.avatarTxt}>{getInitial(item.authorName)}</Text>}
            </View>
          </TouchableOpacity>
          <View style={styles.postMeta}>
            <Text style={styles.authorName}>{item.authorName || 'Student'}</Text>
            <Text style={styles.timeAgo}>@{item.username} · {timeAgo(item.createdAt)}{item.location?.label ? ` · 📍 ${item.location.label}` : ''}</Text>
          </View>
          <View style={styles.typeBadge}><Text style={styles.typeBadgeTxt}>{item.type || 'General'}</Text></View>
        </View>
        <Text style={styles.postContent} numberOfLines={6}>{item.content}</Text>
        {item.image && <Image source={{ uri: item.image }} style={styles.postImage} />}
        <View style={styles.postActions}>
          <TouchableOpacity style={styles.actionBtn} onPress={() => handleLike(item)}>
            <Ionicons name={isLiked ? 'heart' : 'heart-outline'} size={20} color={isLiked ? Colors.red : Colors.grey500} />
            {(item.likes?.length || 0) > 0 && <Text style={[styles.actionTxt, isLiked && { color: Colors.red }]}>{item.likes.length}</Text>}
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionBtn} onPress={() => navigation.navigate('PostDetail', { post: item })}>
            <Ionicons name="chatbubble-outline" size={18} color={Colors.grey500} />
            {(item.commentCount || 0) > 0 && <Text style={styles.actionTxt}>{item.commentCount}</Text>}
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionBtn} onPress={() => reportPost(item.id)}>
            <Ionicons name="flag-outline" size={16} color={Colors.grey400} />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  // ── Render whisper ─────────────────────────────────────────────────────────
  const renderWhisper = ({ item }) => {
    const isLiked = item.likes?.includes(user.uid);
    const filtered = wFilter !== 'All' && item.category !== wFilter;
    if (filtered) return null;
    return (
      <View style={styles.whisperCard}>
        <View style={styles.whisperTop}>
          <View style={styles.wAvatar}><Text style={styles.wAvatarTxt}>{item.pseudoAvatar}</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.wName}>{item.pseudoName}</Text>
            <View style={styles.wCatBadge}><Text style={styles.wCatTxt}>{item.category}</Text></View>
          </View>
          <Text style={styles.wTime}>{timeAgo(item.createdAt)}</Text>
        </View>
        <Text style={styles.wContent}>{item.content}</Text>
        <View style={styles.wActions}>
          <TouchableOpacity style={styles.actionBtn} onPress={() => likeWhisper(item)}>
            <Ionicons name={isLiked ? 'heart' : 'heart-outline'} size={18} color={isLiked ? Colors.red : Colors.grey400} />
            {(item.likes?.length || 0) > 0 && <Text style={[styles.actionTxt, isLiked && { color: Colors.red }]}>{item.likes.length}</Text>}
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const Composer = (
    <View style={styles.composer}>
      <View style={styles.composerRow}>
        <View style={styles.avatarSm}><Text style={styles.avatarSmTxt}>{getInitial(user?.name)}</Text></View>
        <TextInput style={styles.composerInput} placeholder="What's happening on campus?" placeholderTextColor={Colors.grey400} value={postText} onChangeText={setPostText} multiline />
      </View>
      {postText.trim().length > 0 && (
        <View style={styles.composerActions}>
          <TouchableOpacity style={[styles.postBtn, posting && { opacity: 0.6 }]} onPress={handlePost} disabled={posting}>
            {posting ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.postBtnTxt}>Post</Text>}
          </TouchableOpacity>
        </View>
      )}
    </View>
  );

  const WhisperHeader = (
    <View>
      <View style={styles.wHeaderRow}>
        <Text style={styles.wHeadTxt}>👻 Anonymous · NUST verified</Text>
        <TouchableOpacity
          style={[styles.wComposeBtn, dailyUsed >= DAILY_LIMIT && { opacity: 0.4 }]}
          onPress={() => dailyUsed < DAILY_LIMIT ? setCompose(true) : Alert.alert('Daily limit reached', `${DAILY_LIMIT - dailyUsed} Whispers left today.`)}
        >
          <Ionicons name="add" size={16} color="#fff" />
          <Text style={styles.wComposeTxt}>{DAILY_LIMIT - dailyUsed}/{DAILY_LIMIT}</Text>
        </TouchableOpacity>
      </View>
      <FlatList
        horizontal showsHorizontalScrollIndicator={false}
        data={['All', ...W_CATEGORIES]}
        keyExtractor={(c) => c}
        contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 8, gap: 8 }}
        style={{ backgroundColor: '#0f0f1a', maxHeight: 52 }}
        renderItem={({ item }) => (
          <TouchableOpacity style={[styles.wPill, wFilter === item && styles.wPillActive]} onPress={() => setWFilter(item)}>
            <Text style={[styles.wPillTxt, wFilter === item && styles.wPillTxtActive]}>{item}</Text>
          </TouchableOpacity>
        )}
      />
    </View>
  );

  // ── Main Render ────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Campus Feed</Text>
        {activeTab === 'posts' && (
          <TouchableOpacity style={[styles.networkToggle, networkMode && styles.networkToggleActive]} onPress={toggleNetworkMode}>
            <Ionicons name="people" size={14} color={networkMode ? '#fff' : Colors.grey500} />
            <Text style={[styles.networkTxt, networkMode && { color: '#fff' }]}>Network</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Tab toggle */}
      <View style={styles.tabRow}>
        {[{ id: 'posts', label: '📰 Posts' }, { id: 'whispers', label: '👻 Whispers' }].map((t) => (
          <TouchableOpacity key={t.id} style={[styles.tabBtn, activeTab === t.id && styles.tabBtnActive]} onPress={() => setActiveTab(t.id)}>
            <Text style={[styles.tabBtnTxt, activeTab === t.id && styles.tabBtnTxtActive]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ── POSTS TAB ─────────────────────────────────────────────────────── */}
      {activeTab === 'posts' && (
        pLoading
          ? <ActivityIndicator size="large" color={Colors.accent} style={{ marginTop: 40 }} />
          : <FlatList
              data={posts}
              keyExtractor={(i) => i.id}
              renderItem={renderPost}
              contentContainerStyle={{ padding: 12, gap: 12, paddingBottom: 80 }}
              ListHeaderComponent={Composer}
              ListFooterComponent={pMore ? <ActivityIndicator color={Colors.accent} style={{ padding: 16 }} /> : null}
              onEndReached={loadMorePosts}
              onEndReachedThreshold={0.4}
              ListEmptyComponent={<View style={styles.empty}><Text style={styles.emptyIcon}>🌤️</Text><Text style={styles.emptyTxt}>No posts yet. Be the first!</Text></View>}
            />
      )}

      {/* ── WHISPERS TAB ──────────────────────────────────────────────────── */}
      {activeTab === 'whispers' && (
        <View style={styles.whisperBg}>
          {wLoading
            ? <ActivityIndicator size="large" color="#a78bfa" style={{ marginTop: 40 }} />
            : <FlatList
                data={whispers}
                keyExtractor={(i) => i.id}
                renderItem={renderWhisper}
                ListHeaderComponent={WhisperHeader}
                contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 80, gap: 12 }}
                ListFooterComponent={wMore ? <ActivityIndicator color="#a78bfa" style={{ padding: 16 }} /> : null}
                onEndReached={loadMoreWhispers}
                onEndReachedThreshold={0.4}
                ListEmptyComponent={<View style={styles.empty}><Text style={styles.emptyIcon}>🤫</Text><Text style={styles.emptyTxt}>No whispers yet.</Text></View>}
              />
          }
        </View>
      )}

      {/* ── Compose Whisper Modal ──────────────────────────────────────────── */}
      <Modal visible={compose} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setCompose(false)}>
        <SafeAreaView style={styles.modal}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setCompose(false)}><Text style={styles.modalCancel}>Cancel</Text></TouchableOpacity>
            <Text style={styles.modalTitle}>New Whisper</Text>
            <TouchableOpacity onPress={handleWhisperPost} disabled={!wText.trim() || wPosting}>
              {wPosting ? <ActivityIndicator size="small" color="#a78bfa" /> : <Text style={[styles.modalPostBtn, !wText.trim() && { opacity: 0.4 }]}>Post</Text>}
            </TouchableOpacity>
          </View>
          <View style={styles.identityRow}>
            <Text style={{ color: '#888', fontSize: 13, fontFamily: 'Inter-Medium' }}>Posting as </Text>
            <Text style={{ color: '#a78bfa', fontFamily: 'Inter-Bold', fontSize: 13 }}>{getPseudoId(user.uid).emoji} {getPseudoId(user.uid).name}</Text>
            <Text style={{ color: '#555', fontSize: 11, fontFamily: 'Inter-Medium' }}> · resets daily</Text>
          </View>
          <TextInput style={styles.wComposeInput} placeholder="Share anonymously… (280 chars)" placeholderTextColor="#555" value={wText} onChangeText={(t) => setWText(t.slice(0, 280))} multiline autoFocus />
          <Text style={{ textAlign: 'right', paddingHorizontal: 20, color: '#555', fontSize: 12, fontFamily: 'Inter-Medium' }}>{wText.length}/280</Text>
          <View style={{ paddingHorizontal: 20, marginBottom: 16 }}>
            <Text style={{ color: '#555', fontFamily: 'Inter-ExtraBold', fontSize: 10, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 10 }}>CATEGORY</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {W_CATEGORIES.map((c) => (
                <TouchableOpacity key={c} style={[styles.wPill, wCategory === c && styles.wPillActive]} onPress={() => setWCategory(c)}>
                  <Text style={[styles.wPillTxt, wCategory === c && styles.wPillTxtActive]}>{c}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <View style={styles.warnRow}>
            <Ionicons name="shield-checkmark-outline" size={14} color="#f59e0b" />
            <Text style={{ flex: 1, color: '#888', fontSize: 12, fontFamily: 'Inter-Medium', lineHeight: 18 }}>
              Hate speech or bullying results in immediate account suspension.
            </Text>
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container:     { flex: 1, backgroundColor: Colors.grey50 },
  header:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: Colors.grey100 },
  headerTitle:   { fontSize: 20, fontFamily: 'Inter-Black', color: Colors.dark },
  networkToggle: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1.5, borderColor: Colors.grey200 },
  networkToggleActive: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  networkTxt:    { fontSize: 12, fontFamily: 'Inter-Bold', color: Colors.grey500 },
  tabRow:        { flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: Colors.grey100 },
  tabBtn:        { flex: 1, paddingVertical: 13, alignItems: 'center' },
  tabBtnActive:  { borderBottomWidth: 2.5, borderBottomColor: Colors.accent },
  tabBtnTxt:     { fontFamily: 'Inter-SemiBold', fontSize: 14, color: Colors.grey500 },
  tabBtnTxtActive: { color: Colors.accent, fontFamily: 'Inter-Bold' },
  // Post styles
  composer:      { backgroundColor: '#fff', padding: 16, borderRadius: 16, marginBottom: 4, borderWidth: 1, borderColor: Colors.grey100 },
  composerRow:   { flexDirection: 'row', gap: 12 },
  avatarSm:      { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.accent, alignItems: 'center', justifyContent: 'center' },
  avatarSmTxt:   { color: '#fff', fontFamily: 'Inter-Bold', fontSize: 14 },
  composerInput: { flex: 1, minHeight: 60, fontSize: 15, fontFamily: 'Inter-Medium', color: Colors.dark, textAlignVertical: 'top' },
  composerActions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 12 },
  postBtn:       { backgroundColor: Colors.accent, paddingHorizontal: 20, paddingVertical: 8, borderRadius: 999 },
  postBtnTxt:    { color: '#fff', fontFamily: 'Inter-Bold', fontSize: 14 },
  post:          { backgroundColor: '#fff', padding: 16, borderRadius: 16, borderWidth: 1, borderColor: Colors.grey100 },
  postHeader:    { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  avatar:        { width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.accent, alignItems: 'center', justifyContent: 'center' },
  avatarImg:     { width: 44, height: 44, borderRadius: 22 },
  avatarTxt:     { color: '#fff', fontFamily: 'Inter-Bold', fontSize: 16 },
  postMeta:      { flex: 1, marginLeft: 12 },
  authorName:    { fontSize: 15, fontFamily: 'Inter-Bold', color: Colors.dark },
  timeAgo:       { fontSize: 11, fontFamily: 'Inter-Medium', color: Colors.grey400 },
  typeBadge:     { paddingHorizontal: 8, paddingVertical: 4, backgroundColor: Colors.accentPale, borderRadius: 999 },
  typeBadgeTxt:  { fontSize: 10, fontFamily: 'Inter-Bold', color: Colors.accent },
  postContent:   { fontSize: 15, fontFamily: 'Inter-Regular', color: Colors.dark, lineHeight: 22 },
  postImage:     { width: '100%', height: 200, borderRadius: 12, marginTop: 12 },
  postActions:   { flexDirection: 'row', alignItems: 'center', marginTop: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: Colors.grey50, gap: 24 },
  actionBtn:     { flexDirection: 'row', alignItems: 'center', gap: 5 },
  actionTxt:     { fontSize: 13, fontFamily: 'Inter-SemiBold', color: Colors.grey500 },
  // Whisper styles
  whisperBg:     { flex: 1, backgroundColor: '#0f0f1a' },
  wHeaderRow:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#0f0f1a' },
  wHeadTxt:      { fontSize: 13, fontFamily: 'Inter-SemiBold', color: '#888' },
  wComposeBtn:   { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#7C3AED', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20 },
  wComposeTxt:   { color: '#fff', fontFamily: 'Inter-Bold', fontSize: 12 },
  wPill:         { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, backgroundColor: '#1e1e2e' },
  wPillActive:   { backgroundColor: '#7C3AED' },
  wPillTxt:      { fontSize: 12, fontFamily: 'Inter-Bold', color: '#666' },
  wPillTxtActive: { color: '#fff' },
  whisperCard:   { backgroundColor: '#1a1a2e', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: '#2a2a3e', marginTop: 8 },
  whisperTop:    { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 12, gap: 10 },
  wAvatar:       { width: 40, height: 40, borderRadius: 20, backgroundColor: '#2a2a3e', alignItems: 'center', justifyContent: 'center' },
  wAvatarTxt:    { fontSize: 20 },
  wName:         { fontSize: 13, fontFamily: 'Inter-Bold', color: '#e0e0ff', marginBottom: 4 },
  wCatBadge:     { backgroundColor: '#7C3AED22', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, alignSelf: 'flex-start' },
  wCatTxt:       { fontSize: 10, fontFamily: 'Inter-Bold', color: '#a78bfa' },
  wTime:         { fontSize: 11, fontFamily: 'Inter-Medium', color: '#555' },
  wContent:      { fontSize: 15, fontFamily: 'Inter-Regular', color: '#d0d0ff', lineHeight: 24, marginBottom: 12 },
  wActions:      { flexDirection: 'row', gap: 20, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#2a2a3e' },
  // Modal
  modal:         { flex: 1, backgroundColor: '#0f0f1a' },
  modalHeader:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#2a2a3e' },
  modalCancel:   { fontSize: 15, fontFamily: 'Inter-SemiBold', color: '#888' },
  modalTitle:    { fontSize: 16, fontFamily: 'Inter-Black', color: '#fff' },
  modalPostBtn:  { fontSize: 15, fontFamily: 'Inter-Bold', color: '#a78bfa' },
  identityRow:   { flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#2a2a3e' },
  wComposeInput: { flex: 1, padding: 20, fontSize: 17, fontFamily: 'Inter-Regular', color: '#e0e0ff', textAlignVertical: 'top', minHeight: 160 },
  warnRow:       { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginHorizontal: 20, padding: 12, backgroundColor: '#1e1a00', borderRadius: 12, borderWidth: 1, borderColor: '#3a3000' },
  // Shared
  empty:         { alignItems: 'center', paddingTop: 60 },
  emptyIcon:     { fontSize: 44, marginBottom: 12 },
  emptyTxt:      { fontSize: 14, fontFamily: 'Inter-Medium', color: Colors.grey400 },
});
