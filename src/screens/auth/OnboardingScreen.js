import React, { useState } from 'react';
import { View, Text, StyleSheet, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { doc, updateDoc, db } from '../../services/firebase';
import Input from '../../components/Input';
import Button from '../../components/Button';
import { Colors } from '../../theme/colors';

export default function OnboardingScreen({ navigation }) {
  const { user, updateUser } = useAuth();
  const [bio, setBio] = useState(user?.bio || '');
  const [location, setLocation] = useState(user?.location || '');
  const [loading, setLoading] = useState(false);

  const completeOnboarding = async () => {
    setLoading(true);
    try {
       const uid = user.uid || user.id;
       await updateDoc(doc(db, 'users', uid), {
         bio: bio.trim(),
         location: location.trim(),
         onboardingComplete: true
       });
       // updateUser triggers AuthContext to re-evaluate navigator
       await updateUser({ bio: bio.trim(), location: location.trim(), onboardingComplete: true });
    } catch(err) {
       console.error('Onboarding error', err);
    } finally {
       setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.container}>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <Text style={styles.emoji}>🎓</Text>
          <Text style={styles.title}>Welcome to CampusLink!</Text>
          <Text style={styles.subtitle}>Let's set up your profile so other NUST students can know you better.</Text>

          <View style={styles.form}>
            <Input
              label="Bio (Optional)"
              placeholder="E.g. Computer Science Part 2. Love coding."
              value={bio}
              onChangeText={setBio}
              multiline
              style={{ minHeight: 80 }}
            />
            <Input
               label="Location / Hostel (Optional)"
               placeholder="E.g. Gwanda Road, Bulawayo"
               value={location}
               onChangeText={setLocation}
            />
          </View>
          
          <Button 
            title="Complete Setup" 
            onPress={completeOnboarding} 
            loading={loading} 
            style={styles.submitBtn} 
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#fff' },
  container: { flex: 1 },
  scrollContent: { flexGrow: 1, padding: 24, justifyContent: 'center' },
  emoji: { fontSize: 64, textAlign: 'center', marginBottom: 16 },
  title: { fontSize: 26, fontFamily: 'Inter-Black', color: Colors.dark, textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 15, fontFamily: 'Inter-Medium', color: Colors.grey500, textAlign: 'center', marginBottom: 32, lineHeight: 22 },
  form: { marginBottom: 24 },
  submitBtn: { marginTop: 12 },
});
