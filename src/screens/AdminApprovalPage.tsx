import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  TextInput,
  RefreshControl,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useProfileStore } from '../state/useProfileStore';
import { API_BASE_URL } from '../utils/config';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback } from 'react';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useAbsenceStore } from '../state/useAbsenceStore';
import { useLanguageStore } from '../state/useLanguageStore';


export default function AdminApprovalPage() {
  const { tenantSchema } = useProfileStore();
  const { t, locale, setLocale, loadLocale } = useLanguageStore();
  
  const [pendingEntries, setPendingEntries] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);

  // Modal states for Manual Entry
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [employeeAssignedProjects, setEmployeeAssignedProjects] = useState<any[]>([]); // 👈 پروژه‌های فیلترشده برای کارمند انتخابی
  
  const [note, setNote] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const [startDate, setStartDate] = useState(new Date());
  const [endDate, setEndDate] = useState(new Date(Date.now() + 3600000));
  const [showPicker, setShowPicker] = useState<{
    target: 'start' | 'end' | null;
    mode: 'date' | 'time';
  }>({ target: null, mode: 'date' });

  const onChangePicker = (event: any, selectedDate?: Date) => {
    if (event.type === 'dismissed') {
      setShowPicker({ target: null, mode: 'date' });
      return;
    }
    if (selectedDate) {
      if (showPicker.target === 'start') {
        setStartDate(selectedDate);
      } else if (showPicker.target === 'end') {
        setEndDate(selectedDate);
      }
    }
    setShowPicker({ target: null, mode: 'date' });
  };

  // 🌟 هر بار که ادمین وارد این تب می‌شود، داده‌ها به صورت خودکار رفرش می‌شوند
  useFocusEffect(
    useCallback(() => {
      if (tenantSchema) {
        loadPendingEntries();
        loadUsers();
        loadProjects();
      }
    }, [tenantSchema])
  );

  // 1. Load pending entries
  const loadPendingEntries = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/time-entries/pending?tenantSchema=${tenantSchema}`);
      const data = await res.json();
      if (res.ok) {
        setPendingEntries(data.entries || []);
      }
    } catch (error) {
      console.error('Failed to load pending entries:', error);
    }
  };

  // 2. Load users list
  const loadUsers = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/users/list?tenantSchema=${tenantSchema}`);
      const data = await res.json();
      if (res.ok) {
        setUsers(data.users || []);
      }
    } catch (error) {
      console.error('Failed to load users:', error);
    }
  };

  // 3. Load projects
  const loadProjects = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/projects/list?tenantSchema=${tenantSchema}`);
      const data = await res.json();
      if (res.ok) {
        let allProjects: any[] = [];
        data.clients?.forEach((c: any) => {
          c.projects?.forEach((p: any) => {
            allProjects.push({ ...p, clientName: c.name });
          });
        });
        setProjects(allProjects);
      }
    } catch (error) {
      console.error('Failed to load projects:', error);
    }
  };

  // 🌟 انتخاب کارمند در فرم ثبت دستی و دریافت پروژه‌های مختص او
  const handleSelectEmployeeForManualEntry = async (userId: string) => {
    setSelectedUserId(userId);
    setSelectedProjectId(''); // ریست کردن پروژه انتخابی قبلی
    setEmployeeAssignedProjects([]);

    try {
      const res = await fetch(`${API_BASE_URL}/projects/assigned-list?tenantSchema=${tenantSchema}&userId=${userId}&isAdmin=false`);
      const data = await res.json();
      if (res.ok) {
        const assignedIds = data.projects.map((p: any) => p.id);
        // فیلتر کردن پروژه‌های کل شرکت بر اساس لیست مجاز این کارمند
        const filtered = projects.filter((p) => assignedIds.includes(p.id));
        setEmployeeAssignedProjects(filtered);
      }
    } catch (error) {
      console.error('Failed to load assigned projects for user:', error);
    }
  };

  // 4. Approve or reject entry
  const handleAction = async (entryId: string, status: 'approved' | 'rejected') => {
    try {
      const res = await fetch(`${API_BASE_URL}/time-entries/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantSchema,
          entryId,
          status,
        }),
      });

      if (res.ok) {
        Alert.alert('Success', `Entry successfully ${status}.`);
        loadPendingEntries();
      } else {
        Alert.alert('Error', 'Operation failed.');
      }
    } catch (error) {
      Alert.alert('Error', 'Server connection error.');
    }
  };

  // 5. Admin manual entry submission
  const handleAdminSubmit = async () => {
    if (!selectedUserId || !selectedProjectId || !startDate || !endDate || !note.trim()) {
      Alert.alert('Error', 'Please fill in all fields.');
      return;
    }

    try {
      const startTime = startDate.getTime();
      const endTime = endDate.getTime();

      if (isNaN(startTime) || isNaN(endTime) || endTime <= startTime) {
        Alert.alert('Error', 'Invalid start or end time. End time must be after start time.');
        return;
      }

      const duration = Math.round((endTime - startTime) / (1000 * 60));
      const selectedProj = projects.find((p) => p.id === selectedProjectId);
      const selectedUser = users.find((u) => u.id === selectedUserId);

      const payload = {
        tenantSchema,
        userId: selectedUserId,
        userName: selectedUser?.fullName || 'Unknown User',
        projectId: selectedProjectId,
        projectName: selectedProj?.name || 'Unknown Project',
        clientName: selectedProj?.clientName || '',
        startTime,
        endTime,
        duration,
        note: note.trim(),
        isAdminAction: true,
      };


      console.log('Sending Admin Manual Entry Payload:', JSON.stringify(payload, null, 2));

      const res = await fetch(`${API_BASE_URL}/time-entries/manual`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const responseData = await res.json();

      if (res.ok) {
        Alert.alert('Success', 'Time entry added and approved successfully.');
        setModalVisible(false);
        setNote('');
        setSelectedUserId('');
        setSelectedProjectId('');
        setEmployeeAssignedProjects([]);
      } else {
        console.error('Server error response (400):', responseData);
        Alert.alert('Error', responseData.detail || 'Failed to submit entry.');     
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Server connection error.');
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        loadPendingEntries(),
        loadUsers(),
      ]);
    } catch (error) {
      console.error(error);
    } finally {
      setRefreshing(false);
    }
  };
  
  const [assignModalVisible, setAssignModalVisible] = useState(false);
  const [selectedUserForAssign, setSelectedUserForAssign] = useState<string>('');
  const [assignedProjectIds, setAssignedProjectIds] = useState<string[]>([]);

  const fetchAssignedProjectsForUser = async (userId: string) => {
    setSelectedUserForAssign(userId);
    try {
      const res = await fetch(`${API_BASE_URL}/projects/assigned-list?tenantSchema=${tenantSchema}&userId=${userId}&isAdmin=false`);
      const data = await res.json();
      if (res.ok) {
        const ids = data.projects.map((p: any) => p.id);
        setAssignedProjectIds(ids);
      }
    } catch (error) {
      console.error('Failed to load user projects:', error);
    }
  };

  const handleToggleProjectAssignment = async (projectId: string) => {
    if (!selectedUserForAssign) {
      Alert.alert('Error', 'Please select an employee first.');
      return;
    }

    try {
      const res = await fetch(`${API_BASE_URL}/projects/assign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantSchema,
          userId: selectedUserForAssign,
          projectId: projectId,
        }),
      });

      if (res.ok) {
        if (assignedProjectIds.includes(projectId)) {
          setAssignedProjectIds(assignedProjectIds.filter(id => id !== projectId));
        } else {
          setAssignedProjectIds([...assignedProjectIds, projectId]);
        }
      } else {
        Alert.alert('Error', 'Failed to update assignment.');
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Server connection error.');
    }
  };

  const { absences, isLoading, fetchAbsences, updateApproval } = useAbsenceStore();

  useEffect(() => {
    fetchAbsences();
  }, []);

  const handleActionAbsence = async (id: string | undefined, status: string) => {
    if (!id) return;
    const success = await updateApproval(id, status);
    if (success) {
      Alert.alert('Success', `Absence request has been ${status}.`);
    } else {
      Alert.alert('Error', 'Failed to update status.');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>🛡️ {t('adminApprovalPanel')}</Text>
      </View>

      {/* Manual Entry Modal for Admin */}
      <Modal visible={modalVisible} animationType="slide" transparent={true}>
        {/* کدهای مدال دستی بدون تغییر جایگزین شوند */}
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <ScrollView contentContainerStyle={{ paddingBottom: 20 }}>
              <Text style={styles.modalTitle}>{t('manualEntryForEmployee')}</Text>

              {/* انتخاب کارمند */}
              <Text style={styles.label}> {t('selectEmployee')}:</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsRow}>
                {users.map((u) => (
                  <TouchableOpacity
                    key={u.id}
                    style={[styles.chip, selectedUserId === u.id && styles.selectedChip]}
                    onPress={() => handleSelectEmployeeForManualEntry(u.id)}
                  >
                    <Text style={[styles.chipText, selectedUserId === u.id && styles.selectedChipText]}>
                      {u.fullName}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {/* انتخاب پروژه */}
              <Text style={styles.label}> {t('selectProject')}:</Text>
              {!selectedUserId ? (
                <Text style={styles.subLabelHint}>👉 {t('pleaseSelectAnEmployeeFirst')}</Text>
              ) : employeeAssignedProjects.length === 0 ? (
                <Text style={styles.subLabelHint}>⚠️ {t('Noprojectsassignedtothisemployee')}</Text>
              ) : (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsRow}>
                  {employeeAssignedProjects.map((p) => (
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
              )}

              {/* انتخاب زمان شروع */}
              <Text style={styles.label}> {t('startDate')}:</Text>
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

              {/* انتخاب زمان پایان */}
              <Text style={styles.label}> {t('endDate')}:</Text>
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

              {showPicker.target !== null && (
                <DateTimePicker
                  value={showPicker.target === 'start' ? startDate : endDate}
                  mode={showPicker.mode}
                  is24Hour={true}
                  display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                  textColor="#000000"
                  themeVariant="light"
                  onChange={onChangePicker}
                />
              )}

              <Text style={styles.label}> {t('note')}:</Text>
              <TextInput
                style={[styles.input, { height: 60, textAlignVertical: 'top' }]}
                multiline
                placeholder="Admin note..."
                value={note}
                onChangeText={setNote}
              />

              <View style={styles.modalBtnRow}>
                <TouchableOpacity
                  style={[styles.modalBtn, { backgroundColor: '#8E8E93' }]}
                  onPress={() => setModalVisible(false)}
                >
                  <Text style={styles.btnText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modalBtn, { backgroundColor: '#34C759' }]}
                  onPress={handleAdminSubmit}
                >
                  <Text style={styles.btnText}>Save & Approve</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal for Assigning Projects to Users */}
      <Modal visible={assignModalVisible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <ScrollView contentContainerStyle={{ paddingBottom: 20 }}>
              <Text style={styles.modalTitle}>{t('assignProjectstoEmployee')}</Text>

              <Text style={styles.label}> {t('selectEmployee')}:</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsRow}>
                {users.map((u) => (
                  <TouchableOpacity
                    key={u.id}
                    style={[styles.chip, selectedUserForAssign === u.id && styles.selectedChip]}
                    onPress={() => fetchAssignedProjectsForUser(u.id)}
                  >
                    <Text style={[styles.chipText, selectedUserForAssign === u.id && styles.selectedChipText]}>
                      {u.fullName}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Text style={styles.label}> {t('projectsTaptoggleaccess')}:</Text>
              {projects.map((p) => {
                const isAssigned = assignedProjectIds.includes(p.id);
                return (
                  <TouchableOpacity
                    key={p.id}
                    style={[styles.projectRowItem, isAssigned && styles.projectRowItemActive]}
                    onPress={() => handleToggleProjectAssignment(p.id)}
                  >
                    <Text style={[styles.projectRowText, isAssigned && styles.projectRowTextActive]}>
                      {isAssigned ? '✅ ' : '⬜️ '} {p.name} ({p.clientName})
                    </Text>
                  </TouchableOpacity>
                );
              })}

              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: '#8E8E93', marginTop: 20 }]}
                onPress={() => setAssignModalVisible(false)}
              >
                <Text style={styles.btnText}>{t('doneClose')}</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>    

      {/* اسکرول‌وی اصلی صفحه */}
      <ScrollView 
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#007AFF" />
        }
      >
        {/* دکمه‌های مدیریتی بالای صفحه به صورت منظم و تمام‌عرض */}
        <View style={{ marginBottom: 20 }}>
          <TouchableOpacity 
            style={styles.manageProjectsBtn} 
            onPress={() => setAssignModalVisible(true)}
          >
            <Text style={styles.manageProjectsBtnText}>⚙️ {t('manageUserProjects')}</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.manageProjectsBtn, { backgroundColor: '#34C759', marginBottom: 0 }]} 
            onPress={() => {
              loadProjects();
              loadUsers();
              setSelectedUserId('');
              setSelectedProjectId('');
              setEmployeeAssignedProjects([]);
              setModalVisible(true);
            }}
          >
            <Text style={styles.manageProjectsBtnText}>➕ {t('manualEntryForEmployee')}</Text>
          </TouchableOpacity>
        </View>

        {/* 1. بخش Pending Requests */}
        <Text style={styles.sectionTitle}>{t('pendingRequests')} ({pendingEntries.length})</Text>

        {pendingEntries.length === 0 ? (
          <Text style={styles.emptyText}>{t('noPendingEntries')}</Text>
        ) : (
          pendingEntries.map((item) => (
            <View key={item.id} style={styles.card}>
              <Text style={styles.userName}>👤 {t('selectEmployee')}: {item.userName}</Text>
              <Text style={styles.projectText}>📁 {t('selectProject')}: {item.projectName}</Text>
              <Text style={styles.timeText}>
                ⏰ {t('startDate')}: {new Date(item.startTime).toLocaleString()}
              </Text>
              <Text style={styles.timeText}>
                ⏱ {t('endDate')}: {new Date(item.endTime).toLocaleString()} ({item.duration} mins)
              </Text>

              <View style={styles.btnRow}>
                <TouchableOpacity
                  style={[styles.actionBtn, styles.approveBtn]}
                  onPress={() => handleAction(item.id, 'approved')}
                >
                  <Text style={styles.btnText}>{t('approve')}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.actionBtn, styles.rejectBtn]}
                  onPress={() => handleAction(item.id, 'rejected')}
                >
                  <Text style={styles.btnText}>{t('reject')}</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}

        {/* 2. بخش Leave & Absence Approvals (با استایل کاملاً هماهنگ با کارت‌های بالا) */}
        <View style={{ marginTop: 25, marginBottom: 10 }}>
          <Text style={styles.sectionTitle}>{t('leaveAbsenceApprovals')}</Text>
          <Text style={{ fontSize: 12, color: '#8E8E93', marginBottom: 12 }}>{t('reviewAndManageEmployeeAbsenceRequests')}</Text>
        </View>

        {isLoading ? (
          <ActivityIndicator size="large" color="#007AFF" style={{ marginVertical: 20 }} />
        ) : absences.length === 0 ? (
          <Text style={styles.emptyText}>{t('noPendingEntries')}</Text>
        ) : (
          absences.map((abs, index) => (
            <View key={`absence-${abs.id || index}`} style={styles.card}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <Text style={styles.userName}>🏖️ {t('type')}: {abs.absenceType?.toUpperCase()}</Text>
                <View style={[
                  styles.badge, 
                  { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, backgroundColor: abs.approvalStatus === 'approved' ? '#E8F8ED' : abs.approvalStatus === 'rejected' ? '#FDE8E8' : '#FFF3CD' }
                ]}>
                  <Text style={[
                    styles.badgeText, 
                    { color: abs.approvalStatus === 'approved' ? '#34C759' : abs.approvalStatus === 'rejected' ? '#FF3B30' : '#856404', textTransform: 'uppercase' }
                  ]}>
                    {abs.approvalStatus || 'pending'}
                  </Text>
                </View>
              </View>

              <Text style={styles.timeText}>📅 {t('from')}: {abs.startDate} {t('to')}: {abs.endDate}</Text>
              {abs.note ? <Text style={styles.timeText}>📝 {t('note')}: {abs.note}</Text> : null}

              {/* دکمه‌های تایید و رد کاملاً هم‌شکل با کارت‌های کارکرد */}
              <View style={styles.btnRow}>
                <TouchableOpacity 
                  style={[styles.actionBtn, styles.approveBtn]} 
                  onPress={() => handleActionAbsence(abs.id, 'approved')}
                >
                  <Text style={styles.btnText}>{t('approve')}</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={[styles.actionBtn, styles.rejectBtn]} 
                  onPress={() => handleActionAbsence(abs.id, 'rejected')}
                >
                  <Text style={styles.btnText}>{t('reject')}</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView> 
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F2F2F7' },
  header: { padding: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#C7C7CC' },
  title: { fontSize: 18, fontWeight: 'bold', color: '#1C1C1E' },
  adminActionBtn: { backgroundColor: '#007AFF', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  adminActionText: { color: '#FFFFFF', fontSize: 12, fontWeight: 'bold' },
  scroll: { padding: 20 },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#3A3A3C', marginBottom: 15 },
  emptyText: { color: '#8E8E93', fontStyle: 'italic', textAlign: 'center', marginTop: 30 },
  card: { backgroundColor: '#FFFFFF', padding: 15, borderRadius: 10, marginBottom: 15, borderWidth: 1, borderColor: '#C7C7CC' },
  userName: { fontSize: 15, fontWeight: 'bold', color: '#1C1C1E', marginBottom: 4 },
  projectText: { fontSize: 13, color: '#3A3A3C', marginBottom: 4 },
  timeText: { fontSize: 12, color: '#666', marginBottom: 2 },
  btnRow: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 10 },
  actionBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 6, marginLeft: 8 },
  approveBtn: { backgroundColor: '#34C759' },
  rejectBtn: { backgroundColor: '#FF3B30' },
  btnText: { color: '#FFFFFF', fontSize: 13, fontWeight: 'bold' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 20 },
  modalContent: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 20, maxHeight: '90%' },
  modalTitle: { fontSize: 17, fontWeight: 'bold', marginBottom: 15, color: '#1C1C1E' },
  label: { fontSize: 12, fontWeight: '600', color: '#3A3A3C', marginBottom: 4, marginTop: 8 },
  subLabelHint: { fontSize: 12, color: '#8E8E93', fontStyle: 'italic', marginVertical: 6 },
  chipsRow: { flexDirection: 'row', marginBottom: 10 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, backgroundColor: '#F2F2F7', borderRadius: 6, marginRight: 6, borderWidth: 1, borderColor: '#C7C7CC' },
  selectedChip: { backgroundColor: '#007AFF', borderColor: '#007AFF' },
  chipText: { fontSize: 12, color: '#333' },
  selectedChipText: { color: '#FFF', fontWeight: 'bold' },
  input: { backgroundColor: '#F2F2F7', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 6, fontSize: 13, color: '#1C1C1E', borderWidth: 1, borderColor: '#C7C7CC' },
  modalBtnRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 20 },
  modalBtn: { flex: 1, padding: 12, borderRadius: 8, alignItems: 'center', marginHorizontal: 5 },
  dateTimeRow: { 
    flexDirection: 'row', 
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  pickerBtn: { 
    flex: 0.48, 
    backgroundColor: '#F2F2F7', 
    padding: 10, 
    borderRadius: 6, 
    borderWidth: 1, 
    borderColor: '#C7C7CC', 
    alignItems: 'center' 
  },
  pickerBtnText: { 
    fontSize: 12, 
    color: '#1C1C1E', 
    fontWeight: '500' 
  },
  manageProjectsBtn: {
    backgroundColor: '#007AFF',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 15,
  },
  manageProjectsBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  projectRowItem: {
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#C7C7CC',
    marginBottom: 8,
  },
  projectRowItemActive: {
    backgroundColor: '#E8F2FF',
    borderColor: '#007AFF',
  },
  projectRowText: {
    fontSize: 14,
    color: '#333333',
  },
  projectRowTextActive: {
    fontWeight: '600',
    color: '#007AFF',
  },  
  dateText: { fontSize: 13, color: '#3A3A3C', marginBottom: 6 },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  badgeText: { fontSize: 11, fontWeight: 'bold', textTransform: 'uppercase' },
});