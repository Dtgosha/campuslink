import React, { useState } from 'react';
import { View, Text, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import Input from '../../components/Input';
import Button from '../../components/Button';
import { Colors } from '../../theme/colors';

export default function LoginScreen({ navigation }) {
  const { login } = useAuth();
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState(null);

  const handleLogin = async () => {
    if (!email || !password) {
      setError('Please enter your email and password.');
      return;
    }
    setLoading(true);
    setError(null);
    const res = await login(email, password);
    setLoading(false);
    if (!res.success) setError(res.error);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.container}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">

          <View style={styles.header}>
            <Image source={require('../../../assets/icon.png')} style={styles.logo} />
            <Text style={styles.title}>CampusLink</Text>
            <Text style={styles.subtitle}>Your NUST campus, connected.</Text>
          </View>

          <View style={styles.card}>
            {error && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <Input
              label="Email"
              placeholder="your@email.com"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
            />

            <Input
              label="Password"
              placeholder="Enter your password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />

            <Button title="Sign In" onPress={handleLogin} loading={loading} style={styles.submitBtn} />

            <View style={styles.footer}>
              <Text style={styles.footerText}>New to CampusLink? </Text>
              <Text style={styles.link} onPress={() => navigation.navigate('SignUp')}>
                Create account →
              </Text>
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
  header:        { alignItems: 'center', marginBottom: 40 },
  logo:          { width: 72, height: 72, marginBottom: 16, borderRadius: 16 },
  title:         { fontSize: 28, fontFamily: 'Inter-Black', color: '#fff', letterSpacing: -0.5 },
  subtitle:      { fontSize: 14, fontFamily: 'Inter-Medium', color: Colors.grey300, marginTop: 4 },
  card:          { backgroundColor: '#fff', borderRadius: 24, padding: 24, elevation: 8,
                   shadowColor: '#000', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.15, shadowRadius: 24 },
  submitBtn:     { marginTop: 8 },
  errorBox:      { backgroundColor: '#FEF2F2', borderColor: '#FECACA', borderWidth: 1, padding: 12, borderRadius: 12, marginBottom: 16 },
  errorText:     { color: Colors.red, fontSize: 12, fontFamily: 'Inter-SemiBold', textAlign: 'center' },
  footer:        { flexDirection: 'row', justifyContent: 'center', marginTop: 24, paddingTop: 24, borderTopWidth: 1, borderTopColor: Colors.grey100 },
  footerText:    { fontSize: 13, fontFamily: 'Inter-Medium', color: Colors.grey500 },
  link:          { fontSize: 13, fontFamily: 'Inter-Bold', color: Colors.accent },
});
