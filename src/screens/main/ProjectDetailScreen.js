import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  db, doc, getDoc, onSnapshot, updateDoc, getDocs, collection,
  arrayUnion, arrayRemove, serverTimestamp, getInitial, timeAgo,
} from '../../services/firebase';
import { useAuth } from '../../context/AuthContext';
import { Colors } from '../../theme/colors';

export default function ProjectDetailScreen({ route, navigation }) {
  const { projectId } = route.params;
  const { user } = useAuth();
  const [project, setProject] = useState(null);
  const [memberProfiles, setMemberProfiles] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'projects', projectId), async (snap) => {
      if (!snap.exists()) { navigation.goBack(); return; }
      const data = { id: snap.id, ...snap.data() };
      setProject(data);
      // Load member profiles
      const allUids = [...new Set([...(data.members || []), ...(data.requests || [])])];
      const pMap = {};
      await Promise.all(allUids.map(async (uid) => {
        const uSnap = await getDoc(doc(db, 'users', uid));
        if (uSnap.exists()) pMap[uid] = uSnap.data();
      }));
      setMemberProfiles(pMap);
      setLoading(false);
    });
    return unsub;
  }, [projectId]);

  const isCreator = project?.creatorId === user.uid;
  const isMember  = project?.members?.includes(user.uid);

  const handleAcceptRequest = async (uid) => {
    if ((project.members?.length || 0) >= project.maxTeamSize) { Alert.alert('Team is full.'); return; }
    await updateDoc(doc(db, 'projects', projectId), {
      members:  arrayUnion(uid),
      requests: arrayRemove(uid),
    });
  };
  const handleDeclineRequest = (uid) => updateDoc(doc(db, 'projects', projectId), { requests: arrayRemove(uid) });
  const handleLeave = () => {
    if (isCreator) { Alert.alert('Close Project?', 'As creator, leaving will close the project.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Close', style: 'destructive', onPress: () => updateDoc(doc(db, 'projects', projectId), { status: 'Closed' }).then(() => navigation.goBack()) },
    ]); return; }
    Alert.alert('Leave Project?', '', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: () => updateDoc(doc(db, 'projects', projectId), { members: arrayRemove(user.uid) }).then(() => navigation.goBack()) },
    ]);
  };

  if (loading) return <View style={styles.loadWrap}><ActivityIndicator size="large" color={Colors.accent} /></View>;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}><Ionicons name="arrow-back" size={24} color={Colors.dark} /></TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>{project?.title}</Text>
        {isMember && <TouchableOpacity onPress={handleLeave}><Text style={styles.leaveBtn}>{isCreator ? 'Close' : 'Leave'}</Text></TouchableOpacity>}
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }}>
        {/* Meta */}
        <View style={styles.card}>
          <View style={styles.metaRow}>
            <View style={[styles.statusBadge, { backgroundColor: project?.status === 'Open' ? Colors.green + '22' : Colors.grey100 }]}>
              <Text style={[styles.statusTxt, { color: project?.status === 'Open' ? Colors.green : Colors.grey400 }]}>{project?.status}</Text>
            </View>
            <Text style={styles.meta}>{project?.faculty} · {project?.year}</Text>
            {project?.module ? <Text style={styles.meta}>📖 {project.module}</Text> : null}
          </View>
          {project?.description ? <Text style={styles.description}>{project.description}</Text> : null}
          <View style={styles.skillsRow}>
            {(project?.skills || []).map((s) => (
              <View key={s} style={styles.skillBadge}><Text style={styles.skillTxt}>{s}</Text></View>
            ))}
          </View>
        </View>

        {/* Team */}
        <Text style={styles.sectionLabel}>TEAM ({project?.members?.length || 0}/{project?.maxTeamSize})</Text>
        {(project?.members || []).map((uid) => {
          const p = memberProfiles[uid] || {};
          const isOwner = uid === project.creatorId;
          return (
            <View key={uid} style={styles.personCard}>
              <View style={styles.avatar}><Text style={styles.avatarTxt}>{getInitial(p.name || '?')}</Text></View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.name}>{p.name || 'Student'} {isOwner ? '👑' : ''}</Text>
                <Text style={styles.username}>@{p.username || 'student'}</Text>
              </View>
            </View>
          );
        })}

        {/* Join requests (creator only) */}
        {isCreator && (project?.requests || []).length > 0 && (
          <>
            <Text style={styles.sectionLabel}>JOIN REQUESTS ({project.requests.length})</Text>
            {project.requests.map((uid) => {
              const p = memberProfiles[uid] || {};
              return (
                <View key={uid} style={styles.requestCard}>
                  <View style={styles.avatar}><Text style={styles.avatarTxt}>{getInitial(p.name || '?')}</Text></View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={styles.name}>{p.name || 'Student'}</Text>
                    <Text style={styles.username}>@{p.username}</Text>
                  </View>
                  <TouchableOpacity style={styles.acceptBtn} onPress={() => handleAcceptRequest(uid)}>
                    <Text style={styles.acceptTxt}>Accept</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.declineBtn} onPress={() => handleDeclineRequest(uid)}>
                    <Ionicons name="close" size={18} color={Colors.grey500} />
                  </TouchableOpacity>
                </View>
              );
            })}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: Colors.grey50 },
  loadWrap:    { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: Colors.grey100 },
  headerTitle: { flex: 1, fontSize: 16, fontFamily: 'Inter-Black', color: Colors.dark, marginHorizontal: 12 },
  leaveBtn:    { fontSize: 15, fontFamily: 'Inter-Bold', color: Colors.red },
  card:        { backgroundColor: '#fff', borderRadius: 20, padding: 16, borderWidth: 1, borderColor: Colors.grey100 },
  metaRow:     { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 12 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  statusTxt:   { fontSize: 12, fontFamily: 'Inter-Bold' },
  meta:        { fontSize: 12, fontFamily: 'Inter-Medium', color: Colors.grey500 },
  description: { fontSize: 14, fontFamily: 'Inter-Regular', color: Colors.dark, lineHeight: 22, marginBottom: 14 },
  skillsRow:   { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  skillBadge:  { backgroundColor: Colors.accentPale, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  skillTxt:    { fontSize: 11, fontFamily: 'Inter-Bold', color: Colors.accent },
  sectionLabel: { fontSize: 11, fontFamily: 'Inter-ExtraBold', color: Colors.grey400, letterSpacing: 1, textTransform: 'uppercase' },
  personCard:  { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', padding: 14, borderRadius: 16, borderWidth: 1, borderColor: Colors.grey100 },
  requestCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.accentPale, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: Colors.accent + '33' },
  avatar:      { width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.accent, alignItems: 'center', justifyContent: 'center' },
  avatarTxt:   { color: '#fff', fontFamily: 'Inter-Bold', fontSize: 16 },
  name:        { fontSize: 14, fontFamily: 'Inter-Bold', color: Colors.dark },
  username:    { fontSize: 12, fontFamily: 'Inter-Medium', color: Colors.grey400 },
  acceptBtn:   { backgroundColor: Colors.accent, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, marginRight: 8 },
  acceptTxt:   { color: '#fff', fontFamily: 'Inter-Bold', fontSize: 13 },
  declineBtn:  { padding: 6 },
});
