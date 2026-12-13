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
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useProfileStore } from '../state/useProfileStore';
import { API_BASE_URL } from '../utils/config';
import { useLanguageStore } from '../state/useLanguageStore';

export default function RegisterCompanyScreen({ navigation }: { navigation: any }) {
  const { setTenantSchema } = useProfileStore(); 
  const [companyName, setCompanyName] = useState('');
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [password, setPassword] = useState(''); // 👈 استیت رمز عبور
  const [loading, setLoading] = useState(false);
  const { t } = useLanguageStore();

  const handleRegister = async () => {
    if (!companyName.trim() || !adminName.trim() || !adminEmail.trim() || !password.trim()) {
      Alert.alert('Error', 'Please fill in all fields.');
      return;
    }

    if (password.trim().length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters long.');
      return;
    }

    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/auth/register-company`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: companyName.trim(),
          adminName: adminName.trim(),
          adminEmail: adminEmail.trim().toLowerCase(),
          password: password.trim(), // 👈 ارسال رمز عبور به سرور
        }),
      });

      const data = await res.json();

      if (res.ok) {
        if (setTenantSchema) {
          setTenantSchema(data.tenantSchema, data.adminId, data.role, data.companyName);
        }
        Alert.alert('Success', 'Company and Admin registered successfully!');
      } else {
        Alert.alert('Error', data.detail || 'Failed to register company.');
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Server connection error.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.headerContainer}>
            <Text style={styles.title}>🏢 {t('registerNewCompany')}</Text>
            <Text style={styles.subtitle}>{t('setCompanyAdminAccount')}</Text>
          </View>

          <View style={styles.formContainer}>
            <Text style={styles.label}>{t('companyName')}</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Acme GmbH"
              value={companyName}
              onChangeText={setCompanyName}
            />

            <Text style={styles.label}>{t('adminFullName')}</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Jane Doe"
              value={adminName}
              onChangeText={setAdminName}
            />

            <Text style={styles.label}>{t('adminEmailAddress')}</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. admin@acme.de"
              autoCapitalize="none"
              keyboardType="email-address"
              value={adminEmail}
              onChangeText={setAdminEmail}
            />

            <Text style={styles.label}>Password</Text>
            <TextInput
              style={styles.input}
              placeholder="Min. 6 characters"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />

            <TouchableOpacity
              style={styles.submitBtn}
              onPress={handleRegister}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.submitBtnText}>{t('registerInitialize')}</Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F2F2F7' },
  scroll: { padding: 20, justifyContent: 'center', flexGrow: 1 },
  headerContainer: { marginBottom: 30, alignItems: 'center' },
  title: { fontSize: 22, fontWeight: 'bold', color: '#1C1C1E', marginBottom: 6 },
  subtitle: { fontSize: 13, color: '#8E8E93', textAlign: 'center' },
  formContainer: { backgroundColor: '#FFFFFF', padding: 20, borderRadius: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 3 },
  label: { fontSize: 13, fontWeight: '600', color: '#3A3A3C', marginBottom: 6, marginTop: 12 },
  input: { backgroundColor: '#F2F2F7', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8, fontSize: 14, color: '#1C1C1E', borderWidth: 1, borderColor: '#C7C7CC' },
  submitBtn: { backgroundColor: '#007AFF', padding: 14, borderRadius: 8, alignItems: 'center', marginTop: 25 },
  submitBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: 'bold' },
});