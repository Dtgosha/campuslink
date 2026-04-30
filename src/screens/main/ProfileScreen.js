import React from 'react';
import { View, Text, StyleSheet, ScrollView, Image, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { Colors } from '../../theme/colors';
import { getInitial } from '../../services/firebase';
import { Ionicons } from '@expo/vector-icons';
import Button from '../../components/Button';

export default function ProfileScreen({ navigation }) {
  const { user, logout, isAdmin } = useAuth();

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Profile</Text>
        <TouchableOpacity style={styles.headerBtn} onPress={() => navigation.navigate('EditProfile')}>
          <Ionicons name="settings-outline" size={24} color={Colors.dark} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <View style={styles.profileTop}>
            <View style={styles.avatar}>
              {user?.avatar
                ? <Image source={{ uri: user.avatar }} style={styles.avatarImg} />
                : <Text style={styles.avatarText}>{getInitial(user?.name)}</Text>
              }
            </View>
            <View style={styles.meta}>
              <View style={styles.nameRow}>
                <Text style={styles.name}>{user?.name}</Text>
                {isAdmin && <View style={styles.adminBadge}><Ionicons name="shield-checkmark" size={14} color={Colors.accent} /><Text style={styles.adminTxt}>Admin</Text></View>}
              </View>
              <Text style={styles.username}>@{user?.username}</Text>
              <Text style={styles.studentId}>🎓 {user?.studentId}</Text>
            </View>
          </View>

          <View style={styles.infoBox}>
            <Text style={styles.bio}>{user?.bio || 'No bio provided.'}</Text>
            {user?.location && (
              <View style={styles.locationWrap}>
                <Ionicons name="location-outline" size={16} color={Colors.grey500} />
                <Text style={styles.locationTxt}>{user.location}</Text>
              </View>
            )}
          </View>
        </View>

        {/* Action Grid */}
        <View style={styles.actionGrid}>
          <TouchableOpacity style={styles.gridBtn} onPress={() => navigation.navigate('Connections')}>
            <Ionicons name="people" size={24} color={Colors.accent} />
            <Text style={styles.gridBtnTxt}>My Network</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.gridBtn} onPress={() => navigation.navigate('Collab')}>
            <Ionicons name="briefcase" size={24} color={Colors.accent} />
            <Text style={styles.gridBtnTxt}>Collab Hub</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.gridBtn} onPress={() => navigation.navigate('MyListings')}>
            <Ionicons name="pricetags" size={24} color={Colors.accent} />
            <Text style={styles.gridBtnTxt}>My Listings</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.gridBtn} onPress={() => navigation.navigate('EditProfile')}>
            <Ionicons name="create" size={24} color={Colors.accent} />
            <Text style={styles.gridBtnTxt}>Edit Profile</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.actions}>
          {isAdmin && (
            <TouchableOpacity style={styles.adminBtn} onPress={() => navigation.navigate('Admin')}>
              <Ionicons name="shield-checkmark-outline" size={18} color={Colors.accent} />
              <Text style={styles.adminBtnTxt}>Admin Panel</Text>
            </TouchableOpacity>
          )}
          <Button title="Log Out" variant="secondary" onPress={logout} style={{ marginTop: 12 }} textStyle={{ color: Colors.red }} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: Colors.grey50 },
  header:      { padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: Colors.grey100, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerTitle: { fontSize: 20, fontFamily: 'Inter-Black', color: Colors.dark },
  headerBtn:   { padding: 4 },
  scroll:      { padding: 16 },
  card:        { backgroundColor: '#fff', borderRadius: 20, padding: 20, borderWidth: 1, borderColor: Colors.grey100, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 10 },
  profileTop:  { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  avatar:      { width: 72, height: 72, borderRadius: 36, backgroundColor: Colors.accent, alignItems: 'center', justifyContent: 'center' },
  avatarImg:   { width: 72, height: 72, borderRadius: 36 },
  avatarText:  { color: '#fff', fontSize: 28, fontFamily: 'Inter-Bold' },
  meta:        { marginLeft: 16, flex: 1 },
  nameRow:     { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  name:        { fontSize: 20, fontFamily: 'Inter-Bold', color: Colors.dark },
  adminBadge:  { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: Colors.accentPale, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  adminTxt:    { fontSize: 11, fontFamily: 'Inter-Bold', color: Colors.accent },
  username:    { fontSize: 14, fontFamily: 'Inter-Medium', color: Colors.grey500, marginTop: 2 },
  studentId:   { fontSize: 12, fontFamily: 'Inter-Medium', color: Colors.grey400, marginTop: 4 },
  infoBox:     { backgroundColor: Colors.grey50, padding: 16, borderRadius: 16 },
  bio:         { fontSize: 14, fontFamily: 'Inter-Regular', color: Colors.dark, lineHeight: 22 },
  locationWrap: { flexDirection: 'row', alignItems: 'center', marginTop: 12, gap: 6 },
  locationTxt: { fontSize: 13, fontFamily: 'Inter-Medium', color: Colors.grey500 },
  actionGrid:  { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 24 },
  gridBtn:     { flex: 1, minWidth: '45%', backgroundColor: '#fff', padding: 16, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Colors.grey100, gap: 8 },
  gridBtnTxt:  { fontSize: 13, fontFamily: 'Inter-SemiBold', color: Colors.dark },
  actions:     { marginTop: 24, gap: 12 },
  adminBtn:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 14, borderWidth: 1.5, borderColor: Colors.accent, backgroundColor: Colors.accentPale },
  adminBtnTxt: { fontSize: 15, fontFamily: 'Inter-Bold', color: Colors.accent },
});
