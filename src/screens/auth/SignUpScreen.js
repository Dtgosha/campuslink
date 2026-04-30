import React, { useState } from 'react';
import { View, Text, StyleSheet, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import Input from '../../components/Input';
import Button from '../../components/Button';
import { Colors } from '../../theme/colors';

export default function SignUpScreen({ navigation }) {
  const { signUp } = useAuth();
  const [form, setForm]     = useState({ name: '', studentId: '', username: '', email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState(null);

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const handleSignUp = async () => {
    setLoading(true);
    setError(null);
    const res = await signUp(form);
    setLoading(false);
    if (!res.success) setError(res.error);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.container}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">

          <View style={styles.header}>
            <Text style={styles.title}>Create Account</Text>
            <Text style={styles.subtitle}>Join the NUST community</Text>
          </View>

          <View style={styles.card}>
            {error && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <Input label="Full Name"  placeholder="Your full name"       value={form.name}      onChangeText={set('name')} />
            <Input label="Student ID" placeholder="e.g. N0212345A"       value={form.studentId} onChangeText={set('studentId')} autoCapitalize="characters" />
            <Input label="Username"   placeholder="e.g. jdoe (no spaces)" value={form.username}  onChangeText={(t) => setForm((f) => ({ ...f, username: t.toLowerCase() }))} autoCapitalize="none" />
            <Input label="Email"      placeholder="your@email.com"        value={form.email}     onChangeText={set('email')} autoCapitalize="none" keyboardType="email-address" />
            <Input label="Password"   placeholder="Min. 6 characters"     value={form.password}  onChangeText={set('password')} secureTextEntry />

            <Button title="Create Account" onPress={handleSignUp} loading={loading} style={styles.submitBtn} />

            <View style={styles.footer}>
              <Text style={styles.footerText}>Already have an account? </Text>
              <Text style={styles.link} onPress={() => navigation.goBack()}>Sign In</Text>
            </View>
          </View>

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea:      { flex: 1, backgroundColor: Colors.primary },
  container:     { flex: 1 },
  scrollContent: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  header:        { marginBottom: 32 },
  title:         { fontSize: 28, fontFamily: 'Inter-Black', color: '#fff', letterSpacing: -0.5 },
  subtitle:      { fontSize: 15, fontFamily: 'Inter-Medium', color: Colors.grey300, marginTop: 4 },
  card:          { backgroundColor: '#fff', borderRadius: 24, padding: 24, elevation: 8 },
  submitBtn:     { marginTop: 8 },
  errorBox:      { backgroundColor: '#FEF2F2', borderColor: '#FECACA', borderWidth: 1, padding: 12, borderRadius: 12, marginBottom: 16 },
  errorText:     { color: Colors.red, fontSize: 12, fontFamily: 'Inter-SemiBold', textAlign: 'center' },
  footer:        { flexDirection: 'row', justifyContent: 'center', marginTop: 24, paddingTop: 24, borderTopWidth: 1, borderTopColor: Colors.grey100 },
  footerText:    { fontSize: 13, fontFamily: 'Inter-Medium', color: Colors.grey500 },
  link:          { fontSize: 13, fontFamily: 'Inter-Bold', color: Colors.accent },
});
