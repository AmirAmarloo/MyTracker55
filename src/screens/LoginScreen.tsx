import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useProfileStore } from '../state/useProfileStore';
import { API_BASE_URL } from '../utils/config';
import { useLanguageStore } from '../state/useLanguageStore';

export default function LoginScreen({ navigation }: { navigation: any }) {
  const { setTenantSchema } = useProfileStore();
  const { t, locale } = useLanguageStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert(
        locale === 'de' ? 'Fehler' : 'Error',
        locale === 'de' ? 'Bitte E-Mail und Passwort eingeben.' : 'Please enter email and password.'
      );
      return;
    }

    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password: password.trim(),
        }),
      });

      const data = await res.json();

      if (res.ok) {
        if (setTenantSchema) {
          setTenantSchema(data.tenantSchema, data.userId, data.role, data.companyName);
        }
      } else {
        Alert.alert(
          locale === 'de' ? 'Anmeldung fehlgeschlagen' : 'Login Failed',
          data.detail || 'Invalid credentials.'
        );
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Server connection error.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <View style={styles.formWrapper}>
        <Text style={styles.title}>Login</Text>

        <TextInput
          style={styles.input}
          placeholder="email"
          placeholderTextColor="#8E8E93"
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />

        <TextInput
          style={styles.input}
          placeholder="password"
          placeholderTextColor="#8E8E93"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />

        <TouchableOpacity style={styles.loginBtn} onPress={handleLogin} disabled={loading}>
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.loginBtnText}>
              {locale === 'de' ? 'Anmelden' : 'Sign In'}
            </Text>
          )}
        </TouchableOpacity>

        {/* 🌟 لینک‌های ناوبری برای ثبت شرکت جدید و فعال‌سازی حساب کارمند */}
        <View style={styles.linksContainer}>
          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => navigation.navigate('RegisterCompany')}
          >
            <Text style={styles.secondaryBtnText}>
              🏢 {locale === 'de' ? 'Neue Firma registrieren' : 'Register New Company'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.linkBtn}
            onPress={() => navigation.navigate('ActivationScan')}
          >
            <Text style={styles.linkBtnText}>
              🔑 {locale === 'de' ? 'Mitarbeiter-Code aktivieren' : 'Activate Employee Invite Code'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    padding: 24,
  },
  formWrapper: {
    width: '100%',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1C1C1E',
    textAlign: 'center',
    marginBottom: 24,
  },
  input: {
    backgroundColor: '#F9F9FB',
    borderWidth: 1,
    borderColor: '#D1D1D6',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#1C1C1E',
    marginBottom: 14,
  },
  loginBtn: {
    backgroundColor: '#007AFF',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 6,
  },
  loginBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  linksContainer: {
    marginTop: 28,
    borderTopWidth: 1,
    borderTopColor: '#E5E5EA',
    paddingTop: 20,
    gap: 12,
  },
  secondaryBtn: {
    backgroundColor: '#F2F2F7',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#C7C7CC',
  },
  secondaryBtnText: {
    color: '#007AFF',
    fontSize: 14,
    fontWeight: '600',
  },
  linkBtn: {
    paddingVertical: 8,
    alignItems: 'center',
  },
  linkBtnText: {
    color: '#3A3A3C',
    fontSize: 13,
    fontWeight: '500',
  },
});