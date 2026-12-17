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
  const { t } = useLanguageStore();

  const toDateInputValue = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const toTimeInputValue = (d: Date) => {
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
  };

  const applyDatePart = (baseDate: Date, year: number, monthIndex: number, day: number) => {
    const next = new Date(baseDate);
    next.setFullYear(year, monthIndex, day);
    return next;
  };

  const applyTimePart = (baseDate: Date, hours: number, minutes: number) => {
    const next = new Date(baseDate);
    next.setHours(hours, minutes, 0, 0);
    return next;
  };

  const [projects, setProjects] = useState<any[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');

  const [startDate, setStartDate] = useState(new Date());
  const [endDate, setEndDate] = useState(new Date(Date.now() + 3600000));
  const [breakDuration, setBreakDuration] = useState('0');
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
    const breakMins = parseInt(breakDuration, 10) || 0;

    if (breakMins >= totalSpanMinutes) {
      Alert.alert('Error', 'Break duration cannot be greater than or equal to total working time.');
      return;
    }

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
      duration: netDuration,
      totalBreakDuration: breakMins,
      breaks:
        breakMins > 0
          ? [
              {
                id: `manual_break_${Date.now()}`,
                startTime,
                endTime: startTime + breakMins * 60000,
                duration: breakMins,
              },
            ]
          : [],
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

  const handleWebDateChange = (target: 'start' | 'end', value: string) => {
    if (!value) return;
    const [year, month, day] = value.split('-').map(Number);
    if (!year || !month || !day) return;

    if (target === 'start') {
      setStartDate((prev) => applyDatePart(prev, year, month - 1, day));
    } else {
      setEndDate((prev) => applyDatePart(prev, year, month - 1, day));
    }
  };

  const handleWebTimeChange = (target: 'start' | 'end', value: string) => {
    if (!value) return;
    const [hours, minutes] = value.split(':').map(Number);
    if (Number.isNaN(hours) || Number.isNaN(minutes)) return;

    if (target === 'start') {
      setStartDate((prev) => applyTimePart(prev, hours, minutes));
    } else {
      setEndDate((prev) => applyTimePart(prev, hours, minutes));
    }
  };

  const renderDateTimeControls = (target: 'start' | 'end', currentDate: Date) => {
    if (Platform.OS === 'web') {
      return (
        <View style={styles.dateTimeRow}>
          <View style={styles.webInputWrapper}>
            <input
              type="date"
              value={toDateInputValue(currentDate)}
              onChange={(e) => handleWebDateChange(target, e.target.value)}
              style={styles.webDateTimeInput as any}
            />
          </View>

          <View style={styles.webInputWrapper}>
            <input
              type="time"
              value={toTimeInputValue(currentDate)}
              onChange={(e) => handleWebTimeChange(target, e.target.value)}
              style={styles.webDateTimeInput as any}
            />
          </View>
        </View>
      );
    }

    return (
      <View style={styles.dateTimeRow}>
        <TouchableOpacity
          style={styles.pickerBtn}
          onPress={() => setShowPicker({ target, mode: 'date' })}
        >
          <Text style={styles.pickerBtnText}>📅 {currentDate.toLocaleDateString('de-DE')}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.pickerBtn}
          onPress={() => setShowPicker({ target, mode: 'time' })}
        >
          <Text style={styles.pickerBtnText}>
            ⏰ {currentDate.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}
          </Text>
        </TouchableOpacity>
      </View>
    );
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
          {Array.isArray(projects) &&
            projects.map((p) => (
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
        {renderDateTimeControls('start', startDate)}

        <Text style={styles.label}>{t('endTime')}:</Text>
        {renderDateTimeControls('end', endDate)}

        <Text style={styles.label}>{t('breakDurationMinutes')}:</Text>
        <TextInput
          style={styles.input}
          keyboardType="numeric"
          placeholder={t('eg15')}
          value={breakDuration}
          onChangeText={setBreakDuration}
        />

        {Platform.OS !== 'web' && showPicker.target !== null && (
          <DateTimePicker
            value={showPicker.target === 'start' ? startDate : endDate}
            mode={showPicker.mode}
            is24Hour={true}
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            onChange={(event, selected) => {
              const currentTarget = showPicker.target;
              const currentMode = showPicker.mode;
              setShowPicker({ target: null, mode: 'date' });

              if (event.type === 'dismissed' || !selected || !currentTarget) {
                return;
              }

              const updater = (prev: Date) =>
                currentMode === 'date'
                  ? applyDatePart(prev, selected.getFullYear(), selected.getMonth(), selected.getDate())
                  : applyTimePart(prev, selected.getHours(), selected.getMinutes());

              if (currentTarget === 'start') {
                setStartDate(updater);
              } else {
                setEndDate(updater);
              }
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
  dateTimeRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  webInputWrapper: { flex: 1 },
  webDateTimeInput: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    padding: '10px 12px',
    borderRadius: 8,
    fontSize: 14,
    color: '#1C1C1E',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: '#C7C7CC',
    boxSizing: 'border-box',
  } as any,
  pickerBtn: { flex: 0.48, backgroundColor: '#FFFFFF', padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#C7C7CC', alignItems: 'center' },
  pickerBtnText: { fontSize: 14, color: '#1C1C1E', fontWeight: '500' },
  input: { backgroundColor: '#FFFFFF', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8, fontSize: 14, color: '#1C1C1E', borderWidth: 1, borderColor: '#C7C7CC' },
  submitBtn: { backgroundColor: '#34C759', padding: 15, borderRadius: 10, alignItems: 'center', marginTop: 30 },
  submitBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: 'bold' },
});
