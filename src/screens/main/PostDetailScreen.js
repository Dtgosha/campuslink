import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, ActivityIndicator, Alert, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  db, collection, query, orderBy, onSnapshot, getDocs,
  addDoc, updateDoc, doc, arrayUnion, arrayRemove,
  serverTimestamp, increment, timeAgo, getInitial,
} from '../../services/firebase';
import { useAuth } from '../../context/AuthContext';
import { reportContent, REPORT_REASONS } from '../../services/moderation';
import { Colors } from '../../theme/colors';

const PAGE = 15;

export default function PostDetailScreen({ route, navigation }) {
  const { post } = route.params;
  const { user } = useAuth();
  const [comments, setComments]         = useState([]);
  const [loading, setLoading]           = useState(true);
  const [commentText, setCommentText]   = useState('');
  const [replyTo, setReplyTo]           = useState(null); // { id, authorName }
  const [posting, setPosting]           = useState(false);
  const [expanded, setExpanded]         = useState({});   // { [commentId]: replies[] }
  const inputRef = useRef(null);

  const isPostLiked = post.likes?.includes(user?.uid);

  useEffect(() => {
    const q = query(collection(db, `feedPosts/${post.id}/comments`), orderBy('createdAt', 'asc'));
    let mounted = true;
    const unsub = onSnapshot(q, (snap) => {
      if (mounted) {
        setComments(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setLoading(false);
      }
    });
    return () => { mounted = false; unsub(); };
  }, [post.id]);

  const loadReplies = async (commentId) => {
    if (expanded[commentId]) { setExpanded((e) => ({ ...e, [commentId]: null })); return; }
    const snap = await getDocs(
      query(collection(db, `feedPosts/${post.id}/comments/${commentId}/replies`), orderBy('createdAt', 'asc'))
    );
    setExpanded((e) => ({ ...e, [commentId]: snap.docs.map((d) => ({ id: d.id, ...d.data() })) }));
  };

  const handleSubmit = async () => {
    const text = commentText.trim();
    if (!text || !user) return;
    setPosting(true);
    try {
      const payload = { userId: user.uid, authorName: user.name, username: user.username, content: text, likes: [], createdAt: serverTimestamp() };
      if (replyTo) {
        await addDoc(collection(db, `feedPosts/${post.id}/comments/${replyTo.id}/replies`), payload);
        setExpanded((e) => ({ ...e, [replyTo.id]: null })); // refresh on next load
      } else {
        await addDoc(collection(db, `feedPosts/${post.id}/comments`), payload);
        await updateDoc(doc(db, 'feedPosts', post.id), { commentCount: increment(1) });
      }
      setCommentText('');
      setReplyTo(null);
    } catch (err) { console.error(err); }
    finally { setPosting(false); }
  };

  const likeComment = async (commentId, likes) => {
    if (!user) return;
    const ref = doc(db, `feedPosts/${post.id}/comments`, commentId);
    const liked = likes?.includes(user.uid);
    await updateDoc(ref, { likes: liked ? arrayRemove(user.uid) : arrayUnion(user.uid) });
  };

  const handleReport = (contentId, type, collPath) => {
    Alert.alert('Report Content', 'Why are you reporting this?',
      REPORT_REASONS.map((r) => ({
        text: r,
        onPress: async () => {
          const res = await reportContent({ contentId, contentType: type, contentCollection: collPath, reason: r, reportedBy: user.uid });
          Alert.alert(res.success ? '✓ Reported' : 'Note', res.success ? 'Thank you. Our team will review it.' : res.error);
        },
      })).concat([{ text: 'Cancel', style: 'cancel' }])
    );
  };

  const renderComment = ({ item }) => {
    const liked = item.likes?.includes(user?.uid);
    const replies = expanded[item.id];
    return (
      <View style={styles.commentWrap}>
        <View style={styles.commentRow}>
          <View style={styles.avatarSm}><Text style={styles.avatarTxt}>{getInitial(item.authorName)}</Text></View>
          <View style={styles.commentBody}>
            <Text style={styles.commentAuthor}>{item.authorName} <Text style={styles.commentUser}>@{item.username}</Text></Text>
            <Text style={styles.commentContent}>{item.content}</Text>
            <View style={styles.commentActions}>
              <TouchableOpacity style={styles.actionRow} onPress={() => likeComment(item.id, item.likes)}>
                <Ionicons name={liked ? 'heart' : 'heart-outline'} size={14} color={liked ? Colors.red : Colors.grey400} />
                {(item.likes?.length || 0) > 0 && <Text style={styles.actionTxt}>{item.likes.length}</Text>}
              </TouchableOpacity>
              <TouchableOpacity onPress={() => { setReplyTo({ id: item.id, authorName: item.authorName }); inputRef.current?.focus(); }}>
                <Text style={styles.replyBtn}>Reply</Text>
              </TouchableOpacity>
              <Text style={styles.timeLabel}>{timeAgo(item.createdAt)}</Text>
              <TouchableOpacity onPress={() => handleReport(item.id, 'comment', `feedPosts/${post.id}/comments`)}>
                <Ionicons name="flag-outline" size={13} color={Colors.grey300} />
              </TouchableOpacity>
            </View>
            {/* Replies toggle */}
            <TouchableOpacity onPress={() => loadReplies(item.id)} style={{ marginTop: 4 }}>
              <Text style={styles.viewReplies}>
                {replies ? '▲ Hide replies' : `▼ View replies`}
              </Text>
            </TouchableOpacity>
            {replies && replies.map((r) => (
              <View key={r.id} style={styles.replyRow}>
                <View style={[styles.avatarSm, styles.avatarXs]}><Text style={styles.avatarTxt}>{getInitial(r.authorName)}</Text></View>
                <View style={styles.commentBody}>
                  <Text style={styles.commentAuthor}>{r.authorName} <Text style={styles.commentUser}>@{r.username}</Text></Text>
                  <Text style={styles.commentContent}>{r.content}</Text>
                  <Text style={styles.timeLabel}>{timeAgo(r.createdAt)}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>
      </View>
    );
  };

  const PostHeader = (
    <View style={styles.postCard}>
      <View style={styles.postHead}>
        <View style={styles.avatar}><Text style={styles.avatarTxt}>{getInitial(post.authorName)}</Text></View>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.authorName}>{post.authorName}</Text>
          <Text style={styles.authorSub}>@{post.username} · {timeAgo(post.createdAt)}</Text>
        </View>
        <TouchableOpacity onPress={() => handleReport(post.id, 'post', 'feedPosts')}>
          <Ionicons name="ellipsis-horizontal" size={20} color={Colors.grey400} />
        </TouchableOpacity>
      </View>
      <Text style={styles.postContent}>{post.content}</Text>
      {post.image && <Image source={{ uri: post.image }} style={styles.postImage} />}
      <View style={styles.postStats}>
        <Ionicons name={isPostLiked ? 'heart' : 'heart-outline'} size={16} color={isPostLiked ? Colors.red : Colors.grey400} />
        <Text style={styles.statTxt}>{post.likes?.length || 0} likes</Text>
        <Ionicons name="chatbubble-outline" size={15} color={Colors.grey400} style={{ marginLeft: 16 }} />
        <Text style={styles.statTxt}>{post.commentCount || 0} comments</Text>
      </View>
      <Text style={styles.sectionLabel}>COMMENTS</Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={Colors.dark} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Post</Text>
      </View>

      {loading
        ? <ActivityIndicator size="large" color={Colors.accent} style={{ marginTop: 40 }} />
        : <FlatList
            data={comments}
            keyExtractor={(i) => i.id}
            renderItem={renderComment}
            ListHeaderComponent={PostHeader}
            contentContainerStyle={{ paddingBottom: 80 }}
            ListEmptyComponent={<Text style={styles.emptyComments}>No comments yet. Be the first!</Text>}
          />
      }

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.inputBar}>
          {replyTo && (
            <View style={styles.replyingTo}>
              <Text style={styles.replyingTxt}>Replying to {replyTo.authorName}</Text>
              <TouchableOpacity onPress={() => setReplyTo(null)}><Ionicons name="close" size={16} color={Colors.grey500} /></TouchableOpacity>
            </View>
          )}
          <View style={styles.inputRow}>
            <TextInput
              ref={inputRef}
              style={styles.input}
              placeholder={replyTo ? `Reply to ${replyTo.authorName}…` : 'Add a comment…'}
              placeholderTextColor={Colors.grey400}
              value={commentText}
              onChangeText={setCommentText}
              multiline
            />
            <TouchableOpacity
              style={[styles.sendBtn, !commentText.trim() && styles.sendDisabled]}
              onPress={handleSubmit}
              disabled={!commentText.trim() || posting}
            >
              {posting ? <ActivityIndicator size="small" color="#fff" /> : <Ionicons name="send" size={16} color="#fff" />}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container:    { flex: 1, backgroundColor: Colors.grey50 },
  header:       { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: Colors.grey100 },
  backBtn:      { marginRight: 12 },
  headerTitle:  { fontSize: 18, fontFamily: 'Inter-Black', color: Colors.dark },
  postCard:     { backgroundColor: '#fff', padding: 16, marginBottom: 8 },
  postHead:     { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  avatar:       { width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.accent, alignItems: 'center', justifyContent: 'center' },
  avatarSm:     { width: 32, height: 32, borderRadius: 16, backgroundColor: Colors.accent, alignItems: 'center', justifyContent: 'center' },
  avatarXs:     { width: 26, height: 26, borderRadius: 13 },
  avatarTxt:    { color: '#fff', fontFamily: 'Inter-Bold', fontSize: 13 },
  authorName:   { fontSize: 15, fontFamily: 'Inter-Bold', color: Colors.dark },
  authorSub:    { fontSize: 12, fontFamily: 'Inter-Medium', color: Colors.grey400 },
  postContent:  { fontSize: 16, fontFamily: 'Inter-Regular', color: Colors.dark, lineHeight: 24, marginBottom: 12 },
  postImage:    { width: '100%', height: 200, borderRadius: 12, marginBottom: 12 },
  postStats:    { flexDirection: 'row', alignItems: 'center', paddingTop: 12, borderTopWidth: 1, borderTopColor: Colors.grey100 },
  statTxt:      { fontSize: 13, fontFamily: 'Inter-Medium', color: Colors.grey500, marginLeft: 4 },
  sectionLabel: { fontSize: 11, fontFamily: 'Inter-ExtraBold', color: Colors.grey400, letterSpacing: 1.5, textTransform: 'uppercase', marginTop: 16 },
  commentWrap:  { backgroundColor: '#fff', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Colors.grey50 },
  commentRow:   { flexDirection: 'row' },
  replyRow:     { flexDirection: 'row', marginTop: 10, marginLeft: 12, paddingLeft: 12, borderLeftWidth: 2, borderLeftColor: Colors.grey200 },
  commentBody:  { flex: 1, marginLeft: 10 },
  commentAuthor: { fontSize: 13, fontFamily: 'Inter-Bold', color: Colors.dark },
  commentUser:  { fontFamily: 'Inter-Medium', color: Colors.grey400, fontSize: 12 },
  commentContent: { fontSize: 14, fontFamily: 'Inter-Regular', color: Colors.dark, lineHeight: 20, marginTop: 4 },
  commentActions: { flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 16 },
  actionRow:    { flexDirection: 'row', alignItems: 'center', gap: 4 },
  actionTxt:    { fontSize: 12, fontFamily: 'Inter-Medium', color: Colors.grey500 },
  replyBtn:     { fontSize: 12, fontFamily: 'Inter-Bold', color: Colors.accent },
  timeLabel:    { fontSize: 11, fontFamily: 'Inter-Medium', color: Colors.grey400 },
  viewReplies:  { fontSize: 12, fontFamily: 'Inter-SemiBold', color: Colors.accent, marginTop: 4 },
  emptyComments: { textAlign: 'center', padding: 32, fontSize: 14, fontFamily: 'Inter-Medium', color: Colors.grey400 },
  inputBar:     { backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: Colors.grey200, paddingHorizontal: 12, paddingVertical: 8 },
  replyingTo:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 6 },
  replyingTxt:  { fontSize: 12, fontFamily: 'Inter-SemiBold', color: Colors.accent },
  inputRow:     { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input:        { flex: 1, backgroundColor: Colors.grey100, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10, fontSize: 14, fontFamily: 'Inter-Medium', color: Colors.dark, maxHeight: 100 },
  sendBtn:      { width: 38, height: 38, borderRadius: 19, backgroundColor: Colors.accent, alignItems: 'center', justifyContent: 'center' },
  sendDisabled: { opacity: 0.4 },
});
