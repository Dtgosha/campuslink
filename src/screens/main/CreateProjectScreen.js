import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity,
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { db, collection, addDoc, serverTimestamp } from '../../services/firebase';
import { useAuth } from '../../context/AuthContext';
import { Colors } from '../../theme/colors';

const FACULTIES  = ['Engineering', 'Science', 'Commerce', 'Applied Sciences', 'Architecture', 'ICT', 'Law', 'Other'];
const YEARS      = ['1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year', 'Postgrad'];
const SKILLS_ALL = ['React Native', 'Python', 'Java', 'UI/UX', 'Data Science', 'Web Dev', 'Research', 'Writing', '3D Modelling', 'Marketing', 'Electronics', 'Accounting', 'Statistics', 'CAD', 'Networking'];

export default function CreateProjectScreen({ navigation }) {
  const { user } = useAuth();
  const [form, setForm] = useState({ title: '', description: '', faculty: 'Engineering', year: '1st Year', module: '' });
  const [selectedSkills, setSelectedSkills] = useState([]);
  const [teamSize, setTeamSize]     = useState(4);
  const [loading, setLoading]       = useState(false);

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const toggleSkill = (s) => setSelectedSkills((prev) => prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]);

  const handleCreate = async () => {
    if (!form.title.trim()) { Alert.alert('Title is required.'); return; }
    setLoading(true);
    try {
      await addDoc(collection(db, 'projects'), {
        creatorId:   user.uid,
        creatorName: user.name,
        title:       form.title.trim(),
        description: form.description.trim(),
        faculty:     form.faculty,
        year:        form.year,
        module:      form.module.trim(),
        skills:      selectedSkills,
        maxTeamSize: teamSize,
        members:     [user.uid],
        requests:    [],
        status:      'Open',
        createdAtTs: Date.now(),
        createdAt:   serverTimestamp(),
      });
      Alert.alert('✓ Project Created!', 'Fellow students can now find and join your project.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (err) {
      Alert.alert('Error', 'Could not create project. Please try again.');
    } finally { setLoading(false); }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}><Ionicons name="arrow-back" size={24} color={Colors.dark} /></TouchableOpacity>
        <Text style={styles.headerTitle}>New Project</Text>
        <TouchableOpacity onPress={handleCreate} disabled={loading}>
          {loading ? <ActivityIndicator size="small" color={Colors.accent} /> : <Text style={styles.createBtn}>Create</Text>}
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.label}>TITLE *</Text>
          <TextInput style={styles.input} value={form.title} onChangeText={set('title')} placeholder="e.g. Smart Campus App" placeholderTextColor={Colors.grey400} />

          <Text style={styles.label}>DESCRIPTION</Text>
          <TextInput style={[styles.input, styles.multiline]} value={form.description} onChangeText={set('description')} placeholder="What's the project about? Goals, timeline…" placeholderTextColor={Colors.grey400} multiline numberOfLines={4} textAlignVertical="top" />

          <Text style={styles.label}>FACULTY</Text>
          <View style={styles.pillWrap}>
            {FACULTIES.map((f) => (
              <TouchableOpacity key={f} style={[styles.pill, form.faculty === f && styles.pillActive]} onPress={() => set('faculty')(f)}>
                <Text style={[styles.pillTxt, form.faculty === f && styles.pillTxtActive]}>{f}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>YEAR LEVEL</Text>
          <View style={styles.pillWrap}>
            {YEARS.map((y) => (
              <TouchableOpacity key={y} style={[styles.pill, form.year === y && styles.pillActive]} onPress={() => set('year')(y)}>
                <Text style={[styles.pillTxt, form.year === y && styles.pillTxtActive]}>{y}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>MODULE / COURSE CODE (optional)</Text>
          <TextInput style={styles.input} value={form.module} onChangeText={set('module')} placeholder="e.g. ESET3101" placeholderTextColor={Colors.grey400} autoCapitalize="characters" />

          <Text style={styles.label}>SKILLS NEEDED</Text>
          <View style={styles.pillWrap}>
            {SKILLS_ALL.map((s) => (
              <TouchableOpacity key={s} style={[styles.pill, selectedSkills.includes(s) && styles.pillActive]} onPress={() => toggleSkill(s)}>
                <Text style={[styles.pillTxt, selectedSkills.includes(s) && styles.pillTxtActive]}>{s}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>MAX TEAM SIZE</Text>
          <View style={styles.teamSizeRow}>
            {[2, 3, 4, 5, 6, 8, 10].map((n) => (
              <TouchableOpacity key={n} style={[styles.sizePill, teamSize === n && styles.sizePillActive]} onPress={() => setTeamSize(n)}>
                <Text style={[styles.sizeTxt, teamSize === n && styles.sizeTxtActive]}>{n}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: '#fff' },
  header:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1, borderBottomColor: Colors.grey100 },
  headerTitle: { fontSize: 17, fontFamily: 'Inter-Black', color: Colors.dark },
  createBtn:   { fontSize: 16, fontFamily: 'Inter-Bold', color: Colors.accent },
  scroll:      { padding: 16, paddingBottom: 40 },
  label:       { fontSize: 11, fontFamily: 'Inter-ExtraBold', color: Colors.grey500, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 8, marginTop: 4 },
  input:       { backgroundColor: Colors.grey50, borderWidth: 1.5, borderColor: Colors.grey200, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, fontFamily: 'Inter-Medium', color: Colors.dark, marginBottom: 20 },
  multiline:   { minHeight: 100, textAlignVertical: 'top' },
  pillWrap:    { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  pill:        { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1.5, borderColor: Colors.grey200 },
  pillActive:  { backgroundColor: Colors.accent, borderColor: Colors.accent },
  pillTxt:     { fontSize: 13, fontFamily: 'Inter-Bold', color: Colors.grey500 },
  pillTxtActive: { color: '#fff' },
  teamSizeRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  sizePill:    { width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, borderColor: Colors.grey200, alignItems: 'center', justifyContent: 'center' },
  sizePillActive: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  sizeTxt:     { fontFamily: 'Inter-Bold', fontSize: 14, color: Colors.grey500 },
  sizeTxtActive: { color: '#fff' },
});
