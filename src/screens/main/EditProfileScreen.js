import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity,
  Image, ActivityIndicator, Alert, Platform, KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { db, doc, updateDoc } from '../../services/firebase';
import { uploadImage } from '../../services/cloudinary';
import { useAuth } from '../../context/AuthContext';
import { Colors } from '../../theme/colors';

export default function EditProfileScreen({ navigation }) {
  const { user, updateUser } = useAuth();
  const [form, setForm] = useState({
    name:     user?.name || '',
    username: user?.username || '',
    bio:      user?.bio || '',
    location: user?.location || '',
  });
  const [avatar, setAvatar]   = useState(user?.avatar || null);
  const [loading, setLoading] = useState(false);

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const pickAvatar = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, aspect: [1, 1], quality: 0.9 });
    if (!result.canceled) setAvatar(result.assets[0].uri);
  };

  const handleSave = async () => {
    if (!form.name.trim()) { Alert.alert('Name cannot be empty.'); return; }
    setLoading(true);
    try {
      let avatarUrl = user.avatar;
      if (avatar && avatar !== user.avatar) {
        const res = await uploadImage(avatar, 'CampusLink_media/avatars');
        if (res.success) avatarUrl = res.url;
      }

      const updates = {
        name:     form.name.trim(),
        username: form.username.toLowerCase().trim(),
        bio:      form.bio.trim(),
        location: form.location.trim(),
        avatar:   avatarUrl,
      };

      await updateDoc(doc(db, 'users', user.uid), updates);
      updateUser(updates);
      Alert.alert('✓ Saved', 'Profile updated successfully.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (err) {
      console.error('[EditProfile]', err);
      Alert.alert('Error', 'Failed to save. Please try again.');
    } finally { setLoading(false); }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}><Ionicons name="arrow-back" size={24} color={Colors.dark} /></TouchableOpacity>
        <Text style={styles.headerTitle}>Edit Profile</Text>
        <TouchableOpacity onPress={handleSave} disabled={loading}>
          {loading
            ? <ActivityIndicator size="small" color={Colors.accent} />
            : <Text style={styles.saveBtn}>Save</Text>
          }
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

          {/* Avatar */}
          <TouchableOpacity style={styles.avatarWrap} onPress={pickAvatar}>
            {avatar
              ? <Image source={{ uri: avatar }} style={styles.avatarImg} />
              : <View style={styles.avatarPlaceholder}><Text style={styles.avatarInitial}>{(user?.name || '?')[0].toUpperCase()}</Text></View>
            }
            <View style={styles.avatarEdit}><Ionicons name="camera" size={16} color="#fff" /></View>
          </TouchableOpacity>

          {/* Student ID — locked */}
          <Text style={styles.label}>STUDENT ID (LOCKED)</Text>
          <View style={[styles.input, styles.inputLocked]}>
            <Text style={styles.lockedText}>{user?.studentId || '—'}</Text>
            <Ionicons name="lock-closed" size={14} color={Colors.grey400} />
          </View>

          <Text style={styles.label}>FULL NAME</Text>
          <TextInput style={styles.inputField} value={form.name} onChangeText={set('name')} placeholder="Your name" placeholderTextColor={Colors.grey400} />

          <Text style={styles.label}>USERNAME</Text>
          <TextInput style={styles.inputField} value={form.username} onChangeText={(t) => set('username')(t.toLowerCase())} placeholder="your_username" placeholderTextColor={Colors.grey400} autoCapitalize="none" />

          <Text style={styles.label}>BIO</Text>
          <TextInput style={[styles.inputField, styles.multiline]} value={form.bio} onChangeText={set('bio')} placeholder="Tell fellow students about yourself…" placeholderTextColor={Colors.grey400} multiline numberOfLines={4} textAlignVertical="top" />

          <Text style={styles.label}>LOCATION / HOSTEL</Text>
          <TextInput style={styles.inputField} value={form.location} onChangeText={set('location')} placeholder="e.g. Ingutsheni Hostel" placeholderTextColor={Colors.grey400} />

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: '#fff' },
  header:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Colors.grey100 },
  headerTitle: { fontSize: 17, fontFamily: 'Inter-Black', color: Colors.dark },
  saveBtn:     { fontSize: 16, fontFamily: 'Inter-Bold', color: Colors.accent },
  scroll:      { padding: 20, paddingBottom: 40, alignItems: 'center' },
  avatarWrap:  { position: 'relative', marginBottom: 28 },
  avatarImg:   { width: 90, height: 90, borderRadius: 45 },
  avatarPlaceholder: { width: 90, height: 90, borderRadius: 45, backgroundColor: Colors.accent, alignItems: 'center', justifyContent: 'center' },
  avatarInitial: { fontSize: 36, color: '#fff', fontFamily: 'Inter-Bold' },
  avatarEdit:  { position: 'absolute', bottom: 0, right: 0, width: 28, height: 28, borderRadius: 14, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  label:       { fontSize: 11, fontFamily: 'Inter-ExtraBold', color: Colors.grey500, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 8, alignSelf: 'flex-start', width: '100%' },
  input:       { width: '100%', flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.grey50, borderWidth: 1.5, borderColor: Colors.grey200, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 20 },
  inputLocked: { backgroundColor: Colors.grey100, justifyContent: 'space-between' },
  lockedText:  { fontSize: 14, fontFamily: 'Inter-SemiBold', color: Colors.grey400 },
  inputField:  { width: '100%', backgroundColor: Colors.grey50, borderWidth: 1.5, borderColor: Colors.grey200, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 20, fontSize: 14, fontFamily: 'Inter-Medium', color: Colors.dark },
  multiline:   { minHeight: 90, textAlignVertical: 'top' },
});
