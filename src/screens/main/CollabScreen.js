import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  db, collection, query, where, orderBy, onSnapshot, getDocs,
  doc, addDoc, updateDoc, serverTimestamp, arrayUnion, timeAgo, getInitial,
} from '../../services/firebase';
import { useAuth } from '../../context/AuthContext';
import { Colors } from '../../theme/colors';

const FACULTIES = ['All', 'Engineering', 'Science', 'Commerce', 'Applied Sciences', 'Architecture', 'ICT', 'Law', 'Other'];
const SKILLS_LIST = ['React Native', 'Python', 'Java', 'UI/UX', 'Data Science', 'Web Dev', 'Research', 'Writing', '3D Modelling', 'Marketing', 'Electronics', 'Accounting'];

export default function CollabScreen({ navigation }) {
  const { user } = useAuth();
  const [tab, setTab]           = useState('browse');
  const [projects, setProjects] = useState([]);
  const [mine, setMine]         = useState([]);
  const [loading, setLoading]   = useState(true);
  const [filterFac, setFilterFac] = useState('All');

  useEffect(() => {
    const q = query(collection(db, 'projects'), where('status', '!=', 'Closed'), orderBy('status'), orderBy('createdAtTs', 'desc'));
    let mounted = true;
    const unsub = onSnapshot(q, (snap) => {
      if (!mounted) return;
      const all = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setProjects(all.filter((p) => !p.members?.includes(user.uid) && p.creatorId !== user.uid));
      setMine(all.filter((p) => p.members?.includes(user.uid) || p.creatorId === user.uid));
      setLoading(false);
    }, () => setLoading(false));
    return () => { mounted = false; unsub(); };
  }, []);

  const handleJoinRequest = async (project) => {
    if (project.requests?.includes(user.uid)) { Alert.alert('Already requested', 'Your request is pending.'); return; }
    await updateDoc(doc(db, 'projects', project.id), { requests: arrayUnion(user.uid) });
    Alert.alert('✓ Request Sent', `${project.creatorName} will review your request.`);
  };

  const displayProjects = (tab === 'browse' ? projects : mine)
    .filter((p) => filterFac === 'All' || p.faculty === filterFac);

  const renderProject = ({ item }) => {
    const isMine     = item.creatorId === user.uid || item.members?.includes(user.uid);
    const isPending  = item.requests?.includes(user.uid);
    const isFull     = item.members?.length >= item.maxTeamSize;

    return (
      <TouchableOpacity style={styles.card} onPress={() => navigation.navigate('ProjectDetail', { projectId: item.id })}>
        <View style={styles.cardTop}>
          <View style={[styles.statusDot, { backgroundColor: isFull ? Colors.grey400 : Colors.green }]} />
          <Text style={styles.cardTitle} numberOfLines={2}>{item.title}</Text>
        </View>
        <Text style={styles.cardDesc} numberOfLines={3}>{item.description}</Text>
        <View style={styles.skillsRow}>
          {(item.skills || []).slice(0, 4).map((s) => (
            <View key={s} style={styles.skillBadge}><Text style={styles.skillTxt}>{s}</Text></View>
          ))}
          {(item.skills || []).length > 4 && <Text style={styles.moreTxt}>+{item.skills.length - 4}</Text>}
        </View>
        <View style={styles.cardFooter}>
          <View style={styles.metaRow}>
            <Ionicons name="person-outline" size={13} color={Colors.grey400} />
            <Text style={styles.metaTxt}>{item.members?.length || 1}/{item.maxTeamSize} · {item.faculty}</Text>
          </View>
          {!isMine && (
            <TouchableOpacity
              style={[styles.joinBtn, (isPending || isFull) && styles.joinBtnDisabled]}
              onPress={() => { if (!isFull && !isPending) handleJoinRequest(item); }}
            >
              <Text style={styles.joinTxt}>{isPending ? '⏳ Pending' : isFull ? 'Full' : '+ Join'}</Text>
            </TouchableOpacity>
          )}
          {isMine && (
            <View style={styles.myBadge}><Text style={styles.myBadgeTxt}>{item.creatorId === user.uid ? '👑 Creator' : '👥 Member'}</Text></View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>🤝 Collab Hub</Text>
        <TouchableOpacity style={styles.createBtn} onPress={() => navigation.navigate('CreateProject')}>
          <Ionicons name="add" size={18} color="#fff" />
          <Text style={styles.createTxt}>New Project</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.tabs}>
        {[{ id: 'browse', label: '🔍 Browse' }, { id: 'mine', label: '👥 My Projects' }].map((t) => (
          <TouchableOpacity key={t.id} style={[styles.tab, tab === t.id && styles.tabActive]} onPress={() => setTab(t.id)}>
            <Text style={[styles.tabTxt, tab === t.id && styles.tabTxtActive]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        horizontal showsHorizontalScrollIndicator={false}
        data={FACULTIES}
        keyExtractor={(f) => f}
        contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 10, gap: 8 }}
        style={{ backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: Colors.grey100, maxHeight: 56 }}
        renderItem={({ item }) => (
          <TouchableOpacity style={[styles.facPill, filterFac === item && styles.facPillActive]} onPress={() => setFilterFac(item)}>
            <Text style={[styles.facTxt, filterFac === item && styles.facTxtActive]}>{item}</Text>
          </TouchableOpacity>
        )}
      />

      {loading
        ? <ActivityIndicator size="large" color={Colors.accent} style={{ marginTop: 40 }} />
        : <FlatList
            data={displayProjects}
            keyExtractor={(i) => i.id}
            renderItem={renderProject}
            contentContainerStyle={{ padding: 12, gap: 12, paddingBottom: 80 }}
            ListEmptyComponent={
              <View style={styles.empty}>
                <Text style={styles.emptyIcon}>{tab === 'mine' ? '📂' : '🔍'}</Text>
                <Text style={styles.emptyTxt}>{tab === 'mine' ? 'No projects yet. Create one!' : 'No open projects found.'}</Text>
                {tab === 'mine' && <TouchableOpacity onPress={() => navigation.navigate('CreateProject')}><Text style={styles.emptyLink}>Create your first project →</Text></TouchableOpacity>}
              </View>
            }
          />
      }
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: Colors.grey50 },
  header:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: Colors.grey100 },
  headerTitle: { fontSize: 20, fontFamily: 'Inter-Black', color: Colors.dark },
  createBtn:   { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: Colors.accent, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 },
  createTxt:   { color: '#fff', fontFamily: 'Inter-Bold', fontSize: 13 },
  tabs:        { flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: Colors.grey100 },
  tab:         { flex: 1, paddingVertical: 13, alignItems: 'center' },
  tabActive:   { borderBottomWidth: 2.5, borderBottomColor: Colors.accent },
  tabTxt:      { fontFamily: 'Inter-SemiBold', fontSize: 14, color: Colors.grey500 },
  tabTxtActive: { color: Colors.accent, fontFamily: 'Inter-Bold' },
  facPill:     { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: Colors.grey200 },
  facPillActive: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  facTxt:      { fontSize: 12, fontFamily: 'Inter-Bold', color: Colors.grey500 },
  facTxtActive: { color: '#fff' },
  card:        { backgroundColor: '#fff', borderRadius: 20, padding: 16, borderWidth: 1, borderColor: Colors.grey100 },
  cardTop:     { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  statusDot:   { width: 8, height: 8, borderRadius: 4 },
  cardTitle:   { flex: 1, fontSize: 16, fontFamily: 'Inter-Bold', color: Colors.dark },
  cardDesc:    { fontSize: 13, fontFamily: 'Inter-Regular', color: Colors.grey600, lineHeight: 20, marginBottom: 12 },
  skillsRow:   { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 14 },
  skillBadge:  { backgroundColor: Colors.accentPale, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  skillTxt:    { fontSize: 11, fontFamily: 'Inter-Bold', color: Colors.accent },
  moreTxt:     { fontSize: 12, fontFamily: 'Inter-Medium', color: Colors.grey400, alignSelf: 'center' },
  cardFooter:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  metaRow:     { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaTxt:     { fontSize: 12, fontFamily: 'Inter-Medium', color: Colors.grey400 },
  joinBtn:     { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, backgroundColor: Colors.accent },
  joinBtnDisabled: { backgroundColor: Colors.grey200 },
  joinTxt:     { fontSize: 13, fontFamily: 'Inter-Bold', color: '#fff' },
  myBadge:     { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, backgroundColor: Colors.grey100 },
  myBadgeTxt:  { fontSize: 11, fontFamily: 'Inter-Bold', color: Colors.grey600 },
  empty:       { alignItems: 'center', paddingTop: 50 },
  emptyIcon:   { fontSize: 48, marginBottom: 12 },
  emptyTxt:    { fontSize: 14, fontFamily: 'Inter-Medium', color: Colors.grey500, marginBottom: 10 },
  emptyLink:   { fontSize: 14, fontFamily: 'Inter-Bold', color: Colors.accent },
});
