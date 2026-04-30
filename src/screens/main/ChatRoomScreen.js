import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput,
  TouchableOpacity, KeyboardAvoidingView, Platform, ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  db, collection, query, orderBy, onSnapshot,
  doc, getDoc, addDoc, updateDoc, serverTimestamp, timeAgo, getInitial,
} from '../../services/firebase';
import { sendPushNotification } from '../../services/notifications';
import { startCall } from '../../services/calling';
import { useAuth } from '../../context/AuthContext';
import { Colors } from '../../theme/colors';

const STUDY_EMOJIS = ['📚','🧠','🔥','✅','💡','🫡','👍'];
const POMODORO_MINS = 25; // study phase
const BREAK_MINS    = 5;

export default function ChatRoomScreen({ route, navigation }) {
  const { user } = useAuth();
  const { chatId, otherUser } = route.params;
  const [messages, setMessages]       = useState([]);
  const [text, setText]               = useState('');
  const [loading, setLoading]         = useState(true);
  const [studySession, setStudySession] = useState(null); // from Firestore
  const [timeLeft, setTimeLeft]       = useState(null);
  const timerRef = useRef(null);
  const flatListRef = useRef(null);

  // Messages listener
  useEffect(() => {
    const q = query(collection(db, `conversations/${chatId}/messages`), orderBy('createdAt', 'asc'));
    let mounted = true;
    const unsub = onSnapshot(q, (snap) => {
      if (!mounted) return;
      setMessages(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setLoading(false);
      markAsRead();
    });
    return () => { mounted = false; unsub(); };
  }, [chatId]);

  // Study session listener
  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'conversations', chatId), (snap) => {
      const ss = snap.data()?.studySession;
      setStudySession(ss || null);
    });
    return unsub;
  }, [chatId]);

  // Countdown timer for study session
  useEffect(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (!studySession?.active) { setTimeLeft(null); return; }
    const update = () => {
      const elapsed   = Date.now() - studySession.startedAt;
      const totalMs   = studySession.duration * 60000;
      const remaining = Math.max(0, totalMs - elapsed);
      setTimeLeft(remaining);
      if (remaining <= 0) {
        const isWork = studySession.phase === 'work';
        // Switch phase
        updateDoc(doc(db, 'conversations', chatId), {
          'studySession.phase':     isWork ? 'break' : 'work',
          'studySession.startedAt': Date.now(),
          'studySession.duration':  isWork ? BREAK_MINS : POMODORO_MINS,
        }).catch(console.error);
      }
    };
    update();
    timerRef.current = setInterval(update, 1000);
    return () => clearInterval(timerRef.current);
  }, [studySession]);

  const markAsRead = async () => {
    try {
      const s = await getDoc(doc(db, 'conversations', chatId));
      if (s.exists() && s.data().lastSender !== user.uid && s.data().unread)
        await updateDoc(doc(db, 'conversations', chatId), { unread: false });
    } catch {}
  };

  const isStudyWork = studySession?.active && studySession?.phase === 'work';

  const handleSend = async (content = text.trim(), type = 'text') => {
    if (!content) return;
    if (type === 'text') setText('');
    try {
      await addDoc(collection(db, `conversations/${chatId}/messages`), {
        senderId: user.uid, text: content, type, createdAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'conversations', chatId), {
        lastMessage: type === 'emoji' ? content : content,
        lastSender: user.uid, lastUpdate: serverTimestamp(), unread: true,
      });
      // Push notification
      const recipientId = otherUser?.uid || otherUser?.id;
      if (recipientId && recipientId !== 'dev_denny') {
        const uSnap = await getDoc(doc(db, 'users', recipientId));
        if (uSnap.exists() && uSnap.data().pushToken)
          await sendPushNotification(uSnap.data().pushToken, `${user.name}`, type === 'emoji' ? content : content, { screen: 'ChatRoom', chatId });
      }
    } catch (err) { console.error('[Chat] Send:', err); if (type === 'text') setText(content); }
  };

  const startStudySession = () => {
    Alert.alert('Start Study Session?', `📚 ${POMODORO_MINS} min focus → 💬 ${BREAK_MINS} min break.\nChat is emoji-only during focus.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: '▶ Start', onPress: () => updateDoc(doc(db, 'conversations', chatId), {
          studySession: { active: true, phase: 'work', startedAt: Date.now(), duration: POMODORO_MINS, startedBy: user.uid }
        })
      },
    ]);
  };

  const endStudySession = () => updateDoc(doc(db, 'conversations', chatId), { studySession: { active: false } });

  const startVoiceCall = () => {
    startCall(chatId, user.name);
  };

  const formatTimer = (ms) => {
    if (!ms) return '';
    const s = Math.ceil(ms / 1000);
    return `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;
  };

  const renderMessage = ({ item, index }) => {
    const isMe   = item.senderId === user.uid;
    const isEmoji = item.type === 'emoji';
    if (isEmoji) return (
      <View style={[styles.emojiReaction, isMe && styles.emojiReactionMe]}>
        <Text style={styles.emojiReactionTxt}>{item.text}</Text>
      </View>
    );
    return (
      <View style={[styles.msgWrapper, isMe ? styles.sentWrapper : styles.recvWrapper]}>
        {!isMe && <View style={styles.msgMiniAvatar}><Text style={styles.miniAvatarText}>{getInitial(otherUser?.name)}</Text></View>}
        <View style={[styles.msg, isMe ? styles.msgSent : styles.msgRecv]}>
          <Text style={[styles.msgText, isMe && styles.msgTextSent]}>{item.text}</Text>
          <Text style={[styles.msgTime, isMe && styles.msgTimeSent]}>{timeAgo(item.createdAt)}</Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={Colors.dark} />
        </TouchableOpacity>
        <View style={styles.headerAvatar}><Text style={styles.headerAvatarText}>{getInitial(otherUser?.name)}</Text></View>
        <View style={styles.headerInfo}>
          <Text style={styles.headerTitle}>{otherUser?.name || 'Student'}</Text>
          <Text style={styles.headerSub}>@{otherUser?.username || 'student'}</Text>
        </View>
        <TouchableOpacity style={styles.headerAction} onPress={startVoiceCall}>
          <Ionicons name="call-outline" size={22} color={Colors.accent} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.headerAction} onPress={studySession?.active ? endStudySession : startStudySession}>
          <Ionicons name={studySession?.active ? 'timer' : 'timer-outline'} size={22} color={studySession?.active ? Colors.green : Colors.grey500} />
        </TouchableOpacity>
      </View>

      {/* Study Session Banner */}
      {studySession?.active && (
        <View style={[styles.studyBanner, studySession.phase === 'break' && styles.studyBannerBreak]}>
          <Text style={styles.studyBannerIcon}>{studySession.phase === 'work' ? '📚' : '☕'}</Text>
          <Text style={styles.studyBannerTxt}>
            {studySession.phase === 'work' ? 'Focus Time' : 'Break Time'} — {formatTimer(timeLeft)}
          </Text>
          <TouchableOpacity onPress={endStudySession}><Text style={styles.studyEndTxt}>End</Text></TouchableOpacity>
        </View>
      )}

      {loading
        ? <ActivityIndicator size="large" color={Colors.accent} style={{ flex: 1 }} />
        : <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(i) => i.id}
            renderItem={renderMessage}
            contentContainerStyle={styles.listContent}
            onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
            onLayout={() => flatListRef.current?.scrollToEnd({ animated: false })}
            ListEmptyComponent={<View style={styles.emptyChat}><Text style={styles.emptyChatText}>Send a message to start!</Text></View>}
          />
      }

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {isStudyWork
          // Emoji-only mode during focus
          ? <View style={styles.emojiBar}>
              <Text style={styles.emojiBarLabel}>📚 Focus mode — react only:</Text>
              <View style={styles.emojiBtns}>
                {STUDY_EMOJIS.map((e) => (
                  <TouchableOpacity key={e} style={styles.emojiStudyBtn} onPress={() => handleSend(e, 'emoji')}>
                    <Text style={styles.emojiBtnTxt}>{e}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          : <View style={styles.inputBar}>
              <View style={styles.inputWrap}>
                <TextInput
                  style={styles.input}
                  placeholder="Message…" placeholderTextColor={Colors.grey400}
                  value={text} onChangeText={setText} multiline maxLength={1000}
                />
              </View>
              <TouchableOpacity style={[styles.sendBtn, !text.trim() && styles.sendBtnDisabled]} onPress={() => handleSend()} disabled={!text.trim()}>
                <Ionicons name="send" size={18} color="#fff" />
              </TouchableOpacity>
            </View>
        }
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container:      { flex: 1, backgroundColor: Colors.grey50 },
  header:         { paddingHorizontal: 12, paddingVertical: 10, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: Colors.grey100, flexDirection: 'row', alignItems: 'center' },
  backBtn:        { padding: 4, marginRight: 4 },
  headerAvatar:   { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.accent, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  headerAvatarText: { color: '#fff', fontFamily: 'Inter-Bold', fontSize: 14 },
  headerInfo:     { flex: 1 },
  headerTitle:    { fontSize: 15, fontFamily: 'Inter-Black', color: Colors.dark },
  headerSub:      { fontSize: 11, fontFamily: 'Inter-Medium', color: Colors.grey400 },
  headerAction:   { padding: 8 },
  studyBanner:    { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: '#F0FDF4' },
  studyBannerBreak: { backgroundColor: '#FFF7ED' },
  studyBannerIcon: { fontSize: 18 },
  studyBannerTxt: { flex: 1, fontFamily: 'Inter-Bold', fontSize: 14, color: Colors.dark },
  studyEndTxt:    { fontFamily: 'Inter-Bold', fontSize: 13, color: Colors.red },
  listContent:    { padding: 16, paddingBottom: 16, flexGrow: 1, justifyContent: 'flex-end' },
  emptyChat:      { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  emptyChatText:  { fontSize: 14, fontFamily: 'Inter-Medium', color: Colors.grey400, textAlign: 'center' },
  msgWrapper:     { flexDirection: 'row', alignItems: 'flex-end', marginBottom: 6 },
  sentWrapper:    { justifyContent: 'flex-end' },
  recvWrapper:    { justifyContent: 'flex-start' },
  msgMiniAvatar:  { width: 24, height: 24, borderRadius: 12, backgroundColor: Colors.accent, marginRight: 8, alignItems: 'center', justifyContent: 'center' },
  miniAvatarText: { color: '#fff', fontSize: 10, fontFamily: 'Inter-Bold' },
  msg:            { maxWidth: '75%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18 },
  msgSent:        { backgroundColor: Colors.accent, borderBottomRightRadius: 4 },
  msgRecv:        { backgroundColor: '#fff', borderBottomLeftRadius: 4, borderWidth: 1, borderColor: Colors.grey100 },
  msgText:        { fontSize: 15, fontFamily: 'Inter-Medium', color: Colors.dark, lineHeight: 22 },
  msgTextSent:    { color: '#fff' },
  msgTime:        { fontSize: 10, fontFamily: 'Inter-Medium', color: Colors.grey400, marginTop: 4, alignSelf: 'flex-end' },
  msgTimeSent:    { color: 'rgba(255,255,255,0.65)' },
  emojiReaction:  { alignSelf: 'flex-start', margin: 6, marginLeft: 14 },
  emojiReactionMe: { alignSelf: 'flex-end', marginRight: 14 },
  emojiReactionTxt: { fontSize: 32 },
  emojiBar:       { backgroundColor: '#F0FDF4', borderTopWidth: 1, borderTopColor: '#D1FAE5', paddingHorizontal: 12, paddingVertical: 10 },
  emojiBarLabel:  { fontSize: 11, fontFamily: 'Inter-SemiBold', color: Colors.green, marginBottom: 8 },
  emojiBtns:      { flexDirection: 'row', gap: 10, justifyContent: 'center' },
  emojiStudyBtn:  { width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Colors.green + '44' },
  emojiBtnTxt:    { fontSize: 22 },
  inputBar:       { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 12, paddingVertical: 10, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: Colors.grey200 },
  inputWrap:      { flex: 1, backgroundColor: Colors.grey100, borderRadius: 20, minHeight: 40, maxHeight: 100, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 8, marginRight: 8 },
  input:          { fontSize: 15, fontFamily: 'Inter-Medium', color: Colors.dark, maxHeight: 100 },
  sendBtn:        { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.accent, alignItems: 'center', justifyContent: 'center' },
  sendBtnDisabled: { opacity: 0.45 },
});
