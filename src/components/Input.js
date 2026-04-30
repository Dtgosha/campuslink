import React, { useState } from 'react';
import { View, TextInput, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Colors } from '../theme/colors';

export default function Input({ 
  label, 
  error, 
  secureTextEntry, 
  style, 
  ...props 
}) {
  const [isFocused, setIsFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(!secureTextEntry);

  return (
    <View style={[styles.container, style]}>
      {label && <Text style={styles.label}>{label}</Text>}
      
      <View style={[
        styles.inputContainer,
        isFocused && styles.inputFocused,
        error && styles.inputError
      ]}>
        <TextInput
          style={styles.input}
          placeholderTextColor={Colors.grey400}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          secureTextEntry={secureTextEntry && !showPassword}
          {...props}
        />
        
        {secureTextEntry && (
          <TouchableOpacity 
            style={styles.eyeBtn} 
            onPress={() => setShowPassword(!showPassword)}
          >
            <Text style={styles.eyeText}>{showPassword ? 'Hide' : 'Show'}</Text>
          </TouchableOpacity>
        )}
      </View>
      
      {error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  label: {
    fontSize: 11,
    fontFamily: 'Inter-ExtraBold',
    color: Colors.dark,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.grey50,
    borderWidth: 1.5,
    borderColor: Colors.grey200,
    borderRadius: 12,
    minHeight: 52,
  },
  inputFocused: {
    borderColor: Colors.accent,
    backgroundColor: '#fff',
  },
  inputError: {
    borderColor: Colors.red,
  },
  input: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: Colors.dark,
  },
  eyeBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  eyeText: {
    fontSize: 12,
    fontFamily: 'Inter-Bold',
    color: Colors.grey500,
  },
  errorText: {
    marginTop: 6,
    fontSize: 12,
    fontFamily: 'Inter-SemiBold',
    color: Colors.red,
  },
});
