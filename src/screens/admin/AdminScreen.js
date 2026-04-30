import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity,
  Image, ActivityIndicator, Alert, FlatList, Platform, KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import {
  db, collection, addDoc, query, where, getDocs, doc, updateDoc, deleteDoc,
  onSnapshot, orderBy, serverTimestamp, timeAgo,
} from '../../services/firebase';
import { uploadImage } from '../../services/cloudinary';
import { useAuth } from '../../context/AuthContext';
import { Colors } from '../../theme/colors';

const ANN_TYPES = ['Academic', 'Event', 'News', 'Church'];

export default function AdminScreen({ navigation }) {
  const { user } = useAuth();
  const [tab, setTab]           = useState('post');
  const [reports, setReports]   = useState([]);
  const [loadingRep, setLoadingRep] = useState(true);

  // Announcement form
  const [form, setForm]     = useState({ title: '', body: '', type: 'Academic', eventDate: '' });
  const [image, setImage]   = useState(null);
  const [pinned, setPinned] = useState(false);
  const [posting, setPosting] = useState(false);

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  // Load reports queue
  useEffect(() => {
    if (tab !== 'reports') return;
    const q = query(collection(db, 'reports'), where('status', '==', 'pending'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      setReports(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setLoadingRep(false);
    });
    return unsub;
  }, [tab]);

  const pickImage = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.9 });
    if (!res.canceled) setImage(res.assets[0].uri);
  };

  const handlePostAnnouncement = async () => {
    if (!form.title.trim() || !form.body.trim()) { Alert.alert('Title and body are required.'); return; }
    setPosting(true);
    try {
      let imageUrl = null;
      if (image) {
        const up = await uploadImage(image, 'CampusLink_media/announcements');
        if (up.success) imageUrl = up.url;
      }
      await addDoc(collection(db, 'announcements'), {
        title:       form.title.trim(),
        body:        form.body.trim(),
        type:        form.type,
        eventDate:   form.eventDate.trim() || null,
        image:       imageUrl,
        author:      user.name,
        pinned,
        createdAtTs: Date.now(),
        createdAt:   serverTimestamp(),
      });
      Alert.alert('✓ Posted', 'Announcement is live on the Home feed.');
      setForm({ title: '', body: '', type: 'Academic', eventDate: '' });
      setImage(null);
      setPinned(false);
    } catch (err) {
      console.error('[Admin] Post:', err);
      Alert.alert('Error', 'Failed to post announcement.');
    } finally { setPosting(false); }
  };

  const dismissReport = async (reportId) => {
    await updateDoc(doc(db, 'reports', reportId), { status: 'dismissed' });
  };

  const removeContent = async (report) => {
    Alert.alert('Remove Content', 'This will permanently delete the flagged item.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove', style: 'destructive',
        onPress: async () => {
          try {
            if (report.contentCollection)
              await deleteDoc(doc(db, report.contentCollection, report.contentId));
            await updateDoc(doc(db, 'reports', report.id), { status: 'resolved' });
          } catch { Alert.alert('Error', 'Could not remove content.'); }
        },
      },
    ]);
  };

  const renderReport = ({ item }) => (
    <View style={styles.reportCard}>
      <View style={styles.reportTop}>
        <View style={[styles.typeBadge, { backgroundColor: Colors.amber + '22' }]}>
          <Text style={[styles.typeTxt, { color: Colors.amber }]}>{item.contentType}</Text>
        </View>
        <Text style={styles.reportTime}>{timeAgo(item.createdAt)}</Text>
      </View>
      <Text style={styles.reportReason}>Reason: <Text style={styles.reportReasonVal}>{item.reason}</Text></Text>
      <Text style={styles.reportId} numberOfLines={1}>Content ID: {item.contentId}</Text>
      <View style={styles.reportActions}>
        <TouchableOpacity style={styles.dismissBtn} onPress={() => dismissReport(item.id)}>
          <Text style={styles.dismissTxt}>Dismiss</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.removeBtn} onPress={() => removeContent(item)}>
          <Text style={styles.removeTxt}>Remove Content</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}><Ionicons name="arrow-back" size={24} color={Colors.dark} /></TouchableOpacity>
        <Text style={styles.headerTitle}>Admin Panel</Text>
        <View style={styles.adminBadge}><Ionicons name="shield-checkmark" size={18} color={Colors.accent} /></View>
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        {[{ id: 'post', label: '📢 Post' }, { id: 'reports', label: '🚩 Reports' }].map((t) => (
          <TouchableOpacity key={t.id} style={[styles.tab, tab === t.id && styles.tabActive]} onPress={() => setTab(t.id)}>
            <Text style={[styles.tabTxt, tab === t.id && styles.tabTxtActive]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === 'post' ? (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
            <Text style={styles.label}>TYPE</Text>
            <View style={styles.pillWrap}>
              {ANN_TYPES.map((t) => (
                <TouchableOpacity key={t} style={[styles.pill, form.type === t && styles.pillActive]} onPress={() => set('type')(t)}>
                  <Text style={[styles.pillTxt, form.type === t && styles.pillTxtActive]}>{t}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>TITLE *</Text>
            <TextInput style={styles.input} value={form.title} onChangeText={set('title')} placeholder="Announcement title" placeholderTextColor={Colors.grey400} />

            <Text style={styles.label}>BODY *</Text>
            <TextInput style={[styles.input, styles.multiline]} value={form.body} onChangeText={set('body')} placeholder="Full announcement details…" placeholderTextColor={Colors.grey400} multiline numberOfLines={5} textAlignVertical="top" />

            <Text style={styles.label}>EVENT DATE (optional, YYYY-MM-DD)</Text>
            <TextInput style={styles.input} value={form.eventDate} onChangeText={set('eventDate')} placeholder="e.g. 2025-06-15" placeholderTextColor={Colors.grey400} />

            <Text style={styles.label}>IMAGE (optional)</Text>
            <TouchableOpacity style={styles.imagePicker} onPress={pickImage}>
              {image ? <Image source={{ uri: image }} style={styles.previewImg} /> : <><Ionicons name="image-outline" size={28} color={Colors.grey400} /><Text style={styles.imagePickerTxt}>Tap to add image</Text></>}
            </TouchableOpacity>

            <TouchableOpacity style={styles.pinRow} onPress={() => setPinned(!pinned)}>
              <Ionicons name={pinned ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={pinned ? Colors.accent : Colors.grey300} />
              <Text style={styles.pinTxt}>Pin this announcement</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.postBtn, posting && { opacity: 0.6 }]} onPress={handlePostAnnouncement} disabled={posting}>
              {posting ? <ActivityIndicator color="#fff" /> : <Text style={styles.postBtnTxt}>Post Announcement</Text>}
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      ) : (
        loadingRep
          ? <ActivityIndicator size="large" color={Colors.accent} style={{ marginTop: 40 }} />
          : <FlatList
              data={reports}
              keyExtractor={(i) => i.id}
              renderItem={renderReport}
              contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 12 }}
              ListEmptyComponent={<View style={styles.emptyRep}><Ionicons name="checkmark-circle" size={48} color={Colors.green} /><Text style={styles.emptyRepTxt}>No pending reports. 🎉</Text></View>}
            />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: '#fff' },
  header:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1, borderBottomColor: Colors.grey100 },
  headerTitle: { fontSize: 18, fontFamily: 'Inter-Black', color: Colors.dark },
  adminBadge:  { padding: 4 },
  tabs:        { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: Colors.grey100 },
  tab:         { flex: 1, paddingVertical: 14, alignItems: 'center' },
  tabActive:   { borderBottomWidth: 2.5, borderBottomColor: Colors.accent },
  tabTxt:      { fontFamily: 'Inter-SemiBold', fontSize: 14, color: Colors.grey500 },
  tabTxtActive: { color: Colors.accent, fontFamily: 'Inter-Bold' },
  form:        { padding: 16, paddingBottom: 40 },
  label:       { fontSize: 11, fontFamily: 'Inter-ExtraBold', color: Colors.grey500, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 8, marginTop: 4 },
  input:       { backgroundColor: Colors.grey50, borderWidth: 1.5, borderColor: Colors.grey200, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, fontFamily: 'Inter-Medium', color: Colors.dark, marginBottom: 20 },
  multiline:   { minHeight: 120 },
  pillWrap:    { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  pill:        { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1.5, borderColor: Colors.grey200 },
  pillActive:  { backgroundColor: Colors.accent, borderColor: Colors.accent },
  pillTxt:     { fontSize: 13, fontFamily: 'Inter-Bold', color: Colors.grey500 },
  pillTxtActive: { color: '#fff' },
  imagePicker: { height: 140, borderWidth: 1.5, borderColor: Colors.grey200, borderStyle: 'dashed', borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  previewImg:  { width: '100%', height: '100%', borderRadius: 12 },
  imagePickerTxt: { fontSize: 13, fontFamily: 'Inter-Medium', color: Colors.grey400, marginTop: 8 },
  pinRow:      { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 24 },
  pinTxt:      { fontSize: 14, fontFamily: 'Inter-SemiBold', color: Colors.dark },
  postBtn:     { backgroundColor: Colors.accent, borderRadius: 14, paddingVertical: 16, alignItems: 'center' },
  postBtnTxt:  { color: '#fff', fontFamily: 'Inter-Black', fontSize: 16 },
  reportCard:  { backgroundColor: Colors.grey50, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: Colors.grey200 },
  reportTop:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  typeBadge:   { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  typeTxt:     { fontSize: 11, fontFamily: 'Inter-Bold' },
  reportTime:  { fontSize: 12, fontFamily: 'Inter-Medium', color: Colors.grey400 },
  reportReason: { fontSize: 14, fontFamily: 'Inter-Medium', color: Colors.dark, marginBottom: 4 },
  reportReasonVal: { fontFamily: 'Inter-Bold', color: Colors.red },
  reportId:    { fontSize: 12, fontFamily: 'Inter-Regular', color: Colors.grey400, marginBottom: 14 },
  reportActions: { flexDirection: 'row', gap: 12 },
  dismissBtn:  { flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1.5, borderColor: Colors.grey300, alignItems: 'center' },
  dismissTxt:  { fontFamily: 'Inter-Bold', fontSize: 13, color: Colors.grey500 },
  removeBtn:   { flex: 1, paddingVertical: 10, borderRadius: 10, backgroundColor: Colors.red, alignItems: 'center' },
  removeTxt:   { fontFamily: 'Inter-Bold', fontSize: 13, color: '#fff' },
  emptyRep:    { alignItems: 'center', paddingTop: 60, gap: 12 },
  emptyRepTxt: { fontSize: 15, fontFamily: 'Inter-SemiBold', color: Colors.grey500 },
});
