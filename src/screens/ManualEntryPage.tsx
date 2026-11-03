import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Platform,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useProfileStore } from '../state/useProfileStore';
import { API_BASE_URL } from '../utils/config';
import { useLanguageStore } from '../state/useLanguageStore';

export default function ManualEntryPage() {
  const { tenantSchema, role, userId } = useProfileStore();
  const [refreshing, setRefreshing] = useState(false);
  const { t, locale, setLocale, loadLocale } = useLanguageStore();
  
  
  const [projects, setProjects] = useState<any[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  
  const [startDate, setStartDate] = useState(new Date());
  const [endDate, setEndDate] = useState(new Date(Date.now() + 3600000));
  const [breakDuration, setBreakDuration] = useState('0'); // 👈 فیلد جدید برای ثبت استراحت (دقیقه)
  const [note, setNote] = useState('');

  const [showPicker, setShowPicker] = useState<{
    target: 'start' | 'end' | null;
    mode: 'date' | 'time';
  }>({ target: null, mode: 'date' });

  useEffect(() => {
    if (tenantSchema) {
      loadProjects();
    }
  }, [tenantSchema, role, userId]);

  const loadProjects = async () => {
    try {
      let url = `${API_BASE_URL}/projects/list?tenantSchema=${tenantSchema}`;
      if (role && role !== 'admin' && userId) {
        url = `${API_BASE_URL}/projects/assigned-list?tenantSchema=${tenantSchema}&userId=${userId}&isAdmin=false`;
      }

      const res = await fetch(url);
      const data = await res.json();
      
      if (res.ok) {
        let allProjects: any[] = [];
        
        if (role === 'admin') {
          data.clients?.forEach((c: any) => {
            c.projects?.forEach((p: any) => {
              allProjects.push({ ...p, clientName: c.name });
            });
          });
        } else {
          allProjects = Array.isArray(data.projects) ? data.projects : (Array.isArray(data) ? data : []);
        }
        
        setProjects(allProjects);
        if (allProjects.length > 0 && !selectedProjectId) {
          setSelectedProjectId(allProjects[0].id);
        }
      }
    } catch (error) {
      console.error('Failed to load projects:', error);
    }
  };

  const handleEmployeeSubmit = async () => {
    if (!selectedProjectId || !note.trim()) {
      Alert.alert('Error', 'Please select a project and provide a note.');
      return;
    }

    const startTime = startDate.getTime();
    const endTime = endDate.getTime();

    if (endTime <= startTime) {
      Alert.alert('Error', 'End time must be after start time.');
      return;
    }

    const totalSpanMinutes = Math.round((endTime - startTime) / (1000 * 60));
    const breakMins = parseInt(breakDuration) || 0;

    if (breakMins >= totalSpanMinutes) {
      Alert.alert('Error', 'Break duration cannot be greater than or equal to total working time.');
      return;
    }

    // محاسبه کار خالص (Net Duration) با کسر استراحت از کل زمان
    const netDuration = totalSpanMinutes - breakMins;
    const selectedProj = projects.find((p) => p.id === selectedProjectId);
    const currentUserId = userId || 'usr_device_user';

    const payload = {
      tenantSchema,
      userId: currentUserId,
      projectId: selectedProjectId,
      projectName: selectedProj?.name || 'Unknown Project',
      clientName: selectedProj?.clientName || '',
      startTime,
      endTime,
      duration: netDuration, // 👈 ارسال کار خالص
      totalBreakDuration: breakMins, // 👈 ارسال مجموع زمان استراحت برای بررسی قوانین ArbZG
      breaks: breakMins > 0 ? [{ id: 'manual_break_1', startTime, endTime: startTime + breakMins * 60000, duration: breakMins }] : [],
      note: note.trim(),
      isAdminAction: false,
    };

    try {
      const res = await fetch(`${API_BASE_URL}/time-entries/manual`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const resData = await res.json();

      if (res.ok) {
        Alert.alert('Success', 'Manual entry submitted successfully and waiting for admin approval.');
        setNote('');
        setBreakDuration('0');
        setSelectedProjectId('');
      } else {
        // نمایش خطای دقیق سرور (مانند خطاهای نقض قوانین ArbZG)
        Alert.alert('Compliance Error', resData.detail || 'Failed to submit manual entry.');
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Server connection error.');
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await loadProjects(); 
    } catch (error) {
      console.error(error);
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>✍️ {t('manualEntry')}</Text>
      </View>

      <ScrollView 
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <Text style={styles.label}>{t('selectProject')}:</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsRow}>
          {Array.isArray(projects) && projects.map((p) => (
            <TouchableOpacity
              key={p.id}
              style={[styles.chip, selectedProjectId === p.id && styles.selectedChip]}
              onPress={() => setSelectedProjectId(p.id)}
            >
              <Text style={[styles.chipText, selectedProjectId === p.id && styles.selectedChipText]}>
                {p.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <Text style={styles.label}>{t('startTime')}:</Text>
        <View style={styles.dateTimeRow}>
          <TouchableOpacity
            style={styles.pickerBtn}
            onPress={() => setShowPicker({ target: 'start', mode: 'date' })}
          >
            <Text style={styles.pickerBtnText}>📅 {startDate.toLocaleDateString()}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.pickerBtn}
            onPress={() => setShowPicker({ target: 'start', mode: 'time' })}
          >
            <Text style={styles.pickerBtnText}>⏰ {startDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.label}>{t('endTime')}:</Text>
        <View style={styles.dateTimeRow}>
          <TouchableOpacity
            style={styles.pickerBtn}
            onPress={() => setShowPicker({ target: 'end', mode: 'date' })}
          >
            <Text style={styles.pickerBtnText}>📅 {endDate.toLocaleDateString()}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.pickerBtn}
            onPress={() => setShowPicker({ target: 'end', mode: 'time' })}
          >
            <Text style={styles.pickerBtnText}>⏰ {endDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
          </TouchableOpacity>
        </View>

        {/* فیلد ثبت مدت زمان استراحت به دقیقه */}
        <Text style={styles.label}>{t('breakDurationMinutes')}:</Text>
        <TextInput
          style={styles.input}
          keyboardType="numeric"
          placeholder={t('eg15')}
          value={breakDuration}
          onChangeText={setBreakDuration}
        />

        {showPicker.target !== null && (
          <DateTimePicker
            value={showPicker.target === 'start' ? startDate : endDate}
            mode={showPicker.mode}
            is24Hour={true}
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            onChange={(event, date) => {
              if (event.type === 'dismissed') {
                setShowPicker({ target: null, mode: 'date' });
                return;
              }
              if (date) {
                if (showPicker.target === 'start') {
                  setStartDate(date);
                } else if (showPicker.target === 'end') {
                  setEndDate(date);
                }
              }
              setShowPicker({ target: null, mode: 'date' });
            }}
          />
        )}

        <Text style={styles.label}>{t('noteDescription')}:</Text>
        <TextInput
          style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
          multiline
          placeholder={t('whatDidYouWorkOn')}
          value={note}
          onChangeText={setNote}
        />

        <TouchableOpacity style={styles.submitBtn} onPress={handleEmployeeSubmit}>
          <Text style={styles.submitBtnText}>{t('submitforApproval')}</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F2F2F7' },
  header: { padding: 20, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#C7C7CC' },
  title: { fontSize: 18, fontWeight: 'bold', color: '#1C1C1E' },
  scroll: { padding: 20 },
  label: { fontSize: 13, fontWeight: '600', color: '#3A3A3C', marginBottom: 6, marginTop: 12 },
  chipsRow: { flexDirection: 'row', marginBottom: 10 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#FFFFFF', borderRadius: 8, marginRight: 8, borderWidth: 1, borderColor: '#C7C7CC' },
  selectedChip: { backgroundColor: '#007AFF', borderColor: '#007AFF' },
  chipText: { fontSize: 13, color: '#333' },
  selectedChipText: { color: '#FFF', fontWeight: 'bold' },
  dateTimeRow: { flexDirection: 'row', justifyContent: 'space-between' },
  pickerBtn: { flex: 0.48, backgroundColor: '#FFFFFF', padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#C7C7CC', alignItems: 'center' },
  pickerBtnText: { fontSize: 14, color: '#1C1C1E', fontWeight: '500' },
  input: { backgroundColor: '#FFFFFF', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8, fontSize: 14, color: '#1C1C1E', borderWidth: 1, borderColor: '#C7C7CC' },
  submitBtn: { backgroundColor: '#34C759', padding: 15, borderRadius: 10, alignItems: 'center', marginTop: 30 },
  submitBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: 'bold' },
});