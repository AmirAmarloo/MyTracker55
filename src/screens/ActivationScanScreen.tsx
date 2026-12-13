import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Alert,
  TouchableOpacity,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useProfileStore } from '../state/useProfileStore';
import { API_BASE_URL } from '../utils/config';
import { useLanguageStore } from '../state/useLanguageStore';

export default function ActivationScanScreen({ navigation }: { navigation: any }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [scannerOpen, setScannerOpen] = useState(false);
  const scannedRef = useRef(false);

  const [token, setToken] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const { setTenantSchema } = useProfileStore();
  const { locale } = useLanguageStore();

  const handleOpenScanner = async () => {
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        Alert.alert('Permission Required', 'Camera permission is needed to scan QR codes.');
        return;
      }
    }
    scannedRef.current = false;
    setScannerOpen(true);
  };

  const handleBarCodeScanned = (scanResult: any) => {
    if (scannedRef.current) return;
    scannedRef.current = true;

    const dataString = typeof scanResult === 'string' ? scanResult : (scanResult?.data || '');
    let rawData = dataString.trim();

    if (rawData.startsWith('{')) {
      try {
        const parsed = JSON.parse(rawData);
        if (parsed.token) rawData = String(parsed.token).trim();
      } catch (e) {}
    }

    setToken(rawData);
    setScannerOpen(false);
  };

  const handleActivate = async () => {
    if (!token.trim() || !email.trim() || !password.trim()) {
      Alert.alert(
        locale === 'de' ? 'Fehler' : 'Error',
        locale === 'de' ? 'Bitte alle Felder ausfüllen.' : 'Please fill in all fields.'
      );
      return;
    }

    if (password.trim().length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters.');
      return;
    }

    try {
      setLoading(true);
      const response = await fetch(`${API_BASE_URL}/auth/activate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: token.trim(),
          email: email.trim().toLowerCase(),
          password: password.trim(),
        }),
      });

      const data = await response.json();

      if (response.ok) {
        if (setTenantSchema) {
          setTenantSchema(data.tenantSchema, data.userId, data.role, data.companyName);
        }
        Alert.alert(
          locale === 'de' ? 'Erfolg' : 'Success',
          locale === 'de' ? 'Konto erfolgreich aktiviert!' : 'Account activated successfully!'
        );
      } else {
        Alert.alert('Activation Error', data.detail || 'Invalid or expired token.');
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
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>
          🔑 {locale === 'de' ? 'Konto aktivieren' : 'Activate Account'}
        </Text>
        <Text style={styles.subtitle}>
          {locale === 'de'
            ? 'Geben Sie den Einladungscode Ihres Arbeitgebers ein und legen Sie Ihre Zugangsdaten fest.'
            : 'Enter the invite code from your employer and set your email & password.'}
        </Text>

        <View style={styles.formCard}>
          <Text style={styles.label}>Invite Code (Token)</Text>
          <View style={styles.tokenRow}>
            <TextInput
              style={[styles.input, { flex: 1, marginBottom: 0 }]}
              placeholder="EMP_TOKEN_..."
              autoCapitalize="none"
              value={token}
              onChangeText={setToken}
            />
            <TouchableOpacity style={styles.qrBtn} onPress={handleOpenScanner}>
              <Text style={styles.qrBtnText}>📷 QR</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.label}>Email</Text>
          <TextInput
            style={styles.input}
            placeholder="name@company.de"
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />

          <Text style={styles.label}>Create Password</Text>
          <TextInput
            style={styles.input}
            placeholder="Min. 6 characters"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />

          <TouchableOpacity style={styles.submitBtn} onPress={handleActivate} disabled={loading}>
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.submitBtnText}>
                {locale === 'de' ? 'Aktivieren & Anmelden' : 'Activate & Sign In'}
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Text style={styles.backBtnText}>
              ← {locale === 'de' ? 'Zurück zum Login' : 'Back to Login'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* مودال اسکنر دوربین */}
      <Modal visible={scannerOpen} animationType="slide">
        <View style={styles.cameraContainer}>
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={handleBarCodeScanned}
          />
          <View style={styles.cameraOverlay}>
            <Text style={styles.scanHint}>Point camera at QR Code</Text>
            <View style={styles.scanBox} />
            <TouchableOpacity style={styles.closeCamBtn} onPress={() => setScannerOpen(false)}>
              <Text style={styles.closeCamText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F2F2F7' },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  title: { fontSize: 22, fontWeight: 'bold', color: '#1C1C1E', textAlign: 'center', marginBottom: 6 },
  subtitle: { fontSize: 13, color: '#6E6E73', textAlign: 'center', marginBottom: 24, paddingHorizontal: 10 },
  formCard: { backgroundColor: '#FFFFFF', padding: 20, borderRadius: 12, borderWidth: 1, borderColor: '#E5E5EA' },
  label: { fontSize: 13, fontWeight: '600', color: '#3A3A3C', marginBottom: 6, marginTop: 12 },
  tokenRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { backgroundColor: '#F9F9FB', borderWidth: 1, borderColor: '#C7C7CC', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#1C1C1E' },
  qrBtn: { backgroundColor: '#007AFF', paddingHorizontal: 14, paddingVertical: 11, borderRadius: 8 },
  qrBtnText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 13 },
  submitBtn: { backgroundColor: '#34C759', paddingVertical: 14, borderRadius: 8, alignItems: 'center', marginTop: 24 },
  submitBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: 'bold' },
  backBtn: { marginTop: 16, alignItems: 'center', paddingVertical: 6 },
  backBtnText: { color: '#007AFF', fontSize: 14, fontWeight: '500' },
  cameraContainer: { flex: 1, backgroundColor: '#000' },
  cameraOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.4)' },
  scanHint: { color: '#FFF', fontSize: 16, fontWeight: 'bold', marginBottom: 20 },
  scanBox: { width: 240, height: 240, borderWidth: 2, borderColor: '#007AFF', borderRadius: 16, marginBottom: 30 },
  closeCamBtn: { backgroundColor: '#FF3B30', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 8 },
  closeCamText: { color: '#FFF', fontWeight: 'bold', fontSize: 15 },
});