import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useProfileStore } from '../state/useProfileStore';
import { API_BASE_URL } from '../utils/config';
import { useProjectStore } from '../state/useProjectStore';
import { useLanguageStore } from '../state/useLanguageStore';

interface Project {
  id: string;
  name: string;
  description?: string;
  isActive: boolean;
  totalMinutes?: number;
}

interface Client {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  taxId?: string;
  projects: Project[];
}

export default function ProjectsPage() {
  const role = useProfileStore((state) => state.role);
  const { t } = useLanguageStore();
  
  // 🛡️ اگر کاربر ادمین نبود، اجازه ورود به مدیریت پروژه‌ها را نده
  if (role !== 'admin') {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorTitle}>Access Denied</Text>
        <Text style={styles.errorText}>
          You do not have permission to access project management. Only administrators can manage projects.
        </Text>
      </View>
    );
  }

  const { tenantSchema } = useProfileStore();
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [clients, setClients] = useState<Client[]>([]);

  // States for New Client Form
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientAddress, setClientAddress] = useState('');
  const [clientTaxId, setClientTaxId] = useState('');

  // States for New Project Form
  const [selectedClientId, setSelectedClientId] = useState('');
  const [projectName, setProjectName] = useState('');
  const [projectDescription, setProjectDescription] = useState('');

  // States for Editing Project
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [editProjectName, setEditProjectName] = useState('');
  const [editProjectDesc, setEditProjectDesc] = useState('');
  const [editProjectIsActive, setEditProjectIsActive] = useState<boolean>(true);

  // States for Editing Client
  const [editingClientId, setEditingClientId] = useState<string | null>(null);
  const [editClientName, setEditClientName] = useState('');
  const [editClientEmail, setEditClientEmail] = useState('');
  const [editClientPhone, setEditClientPhone] = useState('');
  const [editClientAddress, setEditClientAddress] = useState('');
  const [editClientTaxId, setEditClientTaxId] = useState('');

  const fetchData = async () => {
    if (!tenantSchema) return;
    setIsLoading(true);
    try {
      const response = await fetch(
        `${API_BASE_URL}/projects/list?tenantSchema=${tenantSchema}`
      );
      if (response.ok) {
        const data = await response.json();
        const fetchedClients: Client[] = data.clients || [];
        setClients(fetchedClients);
        const clientsList = Array.isArray(fetchedClients) ? fetchedClients : [];
        
        const allProjects = clientsList.flatMap(client => 
          (client.projects || []).map(p => ({
            id: p.id,
            name: p.name,
            description: p.description,
            isActive: p.isActive,
            clientName: client.name,
          }))
        );
        useProjectStore.getState().setProjects(allProjects);
      }
    } catch (e) {
      console.error('Failed to fetch clients and projects:', e);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, [tenantSchema]);

  const formatWorkTime = (totalMinutes?: number) => {
    if (!totalMinutes || totalMinutes === 0) return '0 min';
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
  };

  const handleCreateClient = async () => {
    if (!clientName.trim()) {
      Alert.alert('Error', 'Please enter a client name.');
      return;
    }
    try {
      const response = await fetch(`${API_BASE_URL}/clients/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantSchema,
          name: clientName.trim(),
          email: clientEmail.trim() || null,
          phone: clientPhone.trim() || null,
          address: clientAddress.trim() || null,
          taxId: clientTaxId.trim() || null,
        }),
      });

      if (response.ok) {
        Alert.alert('Success', 'Client created successfully!');
        setClientName('');
        setClientEmail('');
        setClientPhone('');
        setClientAddress('');
        setClientTaxId('');
        fetchData();
      } else {
        Alert.alert('Error', 'Failed to create client.');
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Network request failed.');
    }
  };

  const handleUpdateClient = async (clientId: string) => {
    if (!editClientName.trim()) {
      Alert.alert('Error', 'Client name cannot be empty.');
      return;
    }
    try {
      const response = await fetch(`${API_BASE_URL}/clients/update`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantSchema,
          clientId,
          name: editClientName.trim(),
          email: editClientEmail.trim() || null,
          phone: editClientPhone.trim() || null,
          address: editClientAddress.trim() || null,
          taxId: editClientTaxId.trim() || null,
        }),
      });

      if (response.ok) {
        Alert.alert('Success', 'Client updated successfully!');
        setEditingClientId(null);
        fetchData();
      } else {
        Alert.alert('Error', 'Failed to update client.');
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Network request failed.');
    }
  };

  const handleCreateProject = async () => {
    if (!selectedClientId || !projectName.trim()) {
      Alert.alert('Error', 'Please select a client and enter a project name.');
      return;
    }
    try {
      const response = await fetch(`${API_BASE_URL}/projects/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantSchema,
          clientId: selectedClientId,
          name: projectName.trim(),
          description: projectDescription.trim() || null,
        }),
      });

      if (response.ok) {
        Alert.alert('Success', 'Project created successfully!');
        setProjectName('');
        setProjectDescription('');
        fetchData();
      } else {
        Alert.alert('Error', 'Failed to create project.');
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Network request failed.');
    }
  };

  const handleUpdateProject = async (projectId: string) => {
    if (!editProjectName.trim()) {
      Alert.alert('Error', 'Project name cannot be empty.');
      return;
    }
    try {
      const response = await fetch(`${API_BASE_URL}/projects/update`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantSchema,
          projectId,
          name: editProjectName.trim(),
          description: editProjectDesc.trim() || null,
          isActive: editProjectIsActive,
        }),
      });

      if (response.ok) {
        Alert.alert('Success', 'Project updated successfully!');
        useProjectStore.getState().updateProject(
          projectId, 
          editProjectName.trim(), 
          editProjectDesc.trim(), 
          editProjectIsActive
        );
        setEditingProjectId(null);
        fetchData();
      } else {
        Alert.alert('Error', 'Failed to update project.');
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Network request failed.');
    }
  };  

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.headerTitle}> {t('clientsProjectsManagement')} </Text>
        <Text style={styles.subtitle}>{t('organizeTaxDetails')}</Text>

        {/* فرم ایجاد مشتری جدید */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>🏢 {t('addNewClient')}</Text>
          <TextInput
            style={styles.input}
            placeholder={t('clientName')}
            placeholderTextColor="#8E8E93"
            value={clientName}
            onChangeText={setClientName}
          />
          <TextInput
            style={styles.input}
            placeholder={t('emailAddress')}
            placeholderTextColor="#8E8E93"
            value={clientEmail}
            onChangeText={setClientEmail}
            keyboardType="email-address"
          />
          <TextInput
            style={styles.input}
            placeholder={t('phoneNumber')}
            placeholderTextColor="#8E8E93"
            value={clientPhone}
            onChangeText={setClientPhone}
            keyboardType="phone-pad"
          />
          <TextInput
            style={styles.input}
            placeholder={t('pTaxID')}
            placeholderTextColor="#8E8E93"
            value={clientTaxId}
            onChangeText={setClientTaxId}
          />
          <TextInput
            style={styles.input}
            placeholder={t('pAddress')}
            placeholderTextColor="#8E8E93"
            value={clientAddress}
            onChangeText={setClientAddress}
          />
          <TouchableOpacity style={styles.addButton} onPress={handleCreateClient}>
            <Text style={styles.addButtonText}>+ {t('saveClient')}</Text>
          </TouchableOpacity>
        </View>

        {/* فرم ایجاد پروژه جدید */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>📁 {t('addProjectToClient')}</Text>
          
          <Text style={styles.label}>{t('selectClient')}:</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsRow}>
            {clients.map((c) => (
              <TouchableOpacity
                key={c.id}
                style={[
                  styles.chip,
                  selectedClientId === c.id && styles.selectedChip,
                ]}
                onPress={() => setSelectedClientId(c.id)}
              >
                <Text
                  style={[
                    styles.chipText,
                    selectedClientId === c.id && styles.selectedChipText,
                  ]}
                >
                  {c.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <TextInput
            style={styles.input}
            placeholder={t('projectName')}
            placeholderTextColor="#8E8E93"
            value={projectName}
            onChangeText={setProjectName}
          />
          <TextInput
            style={styles.input}
            placeholder={t('descriptionOptional')}
            placeholderTextColor="#8E8E93"
            value={projectDescription}
            onChangeText={setProjectDescription}
          />
          <TouchableOpacity style={[styles.addButton, { backgroundColor: '#34C759' }]} onPress={handleCreateProject}>
            <Text style={styles.addButtonText}>+ {t('saveProject')}</Text>
          </TouchableOpacity>
        </View>

        {/* لیست مشتریان و پروژه‌های ثبت‌شده */}
        <Text style={styles.sectionTitle}>{t('registeredClientsPojects')}</Text>

        {isLoading ? (
          <ActivityIndicator size="large" color="#007AFF" style={{ marginTop: 20 }} />
        ) : clients.length === 0 ? (
          <Text style={styles.emptyText}>{t('noClientsFound')}</Text>
        ) : (
          clients.map((c: Client) => (
            <View key={c.id} style={styles.clientCard}>
              {editingClientId === c.id ? (
                /* --- حالت ویرایش مشتری --- */
                <View style={{ paddingVertical: 4 }}>
                  <Text style={styles.cardTitle}>✏️ {t('editClient')}</Text>
                  <TextInput
                    style={styles.input}
                    value={editClientName}
                    onChangeText={setEditClientName}
                    placeholder={t('clientName')}
                    placeholderTextColor="#8E8E93"
                  />
                  <TextInput
                    style={styles.input}
                    value={editClientEmail}
                    onChangeText={setEditClientEmail}
                    placeholder={t('emailAddress')}
                    placeholderTextColor="#8E8E93"
                    keyboardType="email-address"
                  />
                  <TextInput
                    style={styles.input}
                    value={editClientPhone}
                    onChangeText={setEditClientPhone}
                    placeholder={t('phoneNumber')}
                    placeholderTextColor="#8E8E93"
                    keyboardType="phone-pad"
                  />
                  <TextInput
                    style={styles.input}
                    value={editClientTaxId}
                    onChangeText={setEditClientTaxId}
                    placeholder={t('pTaxID')}
                    placeholderTextColor="#8E8E93"
                  />
                  <TextInput
                    style={styles.input}
                    value={editClientAddress}
                    onChangeText={setEditClientAddress}
                    placeholder={t('pAddress')}
                    placeholderTextColor="#8E8E93"
                  />

                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 5 }}>
                    <TouchableOpacity 
                      style={[styles.addButton, { backgroundColor: '#34C759', flex: 1, padding: 10, marginTop: 0 }]} 
                      onPress={() => handleUpdateClient(c.id)}
                    >
                      <Text style={styles.addButtonText}>{t('saveChanges') || 'Save Changes'}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity 
                      style={[styles.addButton, { backgroundColor: '#8E8E93', flex: 1, padding: 10, marginTop: 0 }]} 
                      onPress={() => setEditingClientId(null)}
                    >
                      <Text style={styles.addButtonText}>{t('cancel') || 'Cancel'}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                /* --- حالت نمایش معمولی مشتری --- */
                <View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={styles.clientNameHeader}>🏢 {c.name}</Text>
                    <TouchableOpacity 
                      onPress={() => {
                        setEditingClientId(c.id);
                        setEditClientName(c.name);
                        setEditClientEmail(c.email || '');
                        setEditClientPhone(c.phone || '');
                        setEditClientAddress(c.address || '');
                        setEditClientTaxId(c.taxId || '');
                      }}
                    >
                      <Text style={{ fontSize: 13, color: '#007AFF', fontWeight: '600' }}>{t('editClient')}</Text>
                    </TouchableOpacity>
                  </View>
                  {c.taxId ? <Text style={styles.clientDetail}>{t('taxID')}: {c.taxId}</Text> : null}
                  {c.email ? <Text style={styles.clientDetail}>{t('Email')}: {c.email}</Text> : null}
                  {c.address ? <Text style={styles.clientDetail}>{t('address')}: {c.address}</Text> : null}
                </View>
              )}

              {/* پروژه‌های مشتری */}
              <View style={styles.projectsContainer}>
                <Text style={styles.projectsHeader}>{t('projects')}:</Text>
                {c.projects.length === 0 ? (
                  <Text style={styles.noProjectsText}>{t('noProjectsAddedYet')}</Text>
                ) : (
                  c.projects.map((p: Project) => (
                    <View key={p.id} style={styles.projectRow}>
                      {editingProjectId === p.id ? (
                        /* --- حالت ویرایش پروژه --- */
                        <View style={{ paddingVertical: 8 }}>
                          <TextInput
                            style={styles.input}
                            value={editProjectName}
                            onChangeText={setEditProjectName}
                            placeholder={t('projectName')}
                            placeholderTextColor="#8E8E93"
                          />
                          <TextInput
                            style={styles.input}
                            value={editProjectDesc}
                            onChangeText={setEditProjectDesc}
                            placeholder={t('descriptionOptional')}
                            placeholderTextColor="#8E8E93"
                          />
                          
                          <TouchableOpacity
                            style={[
                              styles.chip,
                              { backgroundColor: editProjectIsActive ? '#34C759' : '#FF3B30', marginBottom: 10, alignSelf: 'flex-start' }
                            ]}
                            onPress={() => setEditProjectIsActive(!editProjectIsActive)}
                          >
                            <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 12 }}>
                              Status: {editProjectIsActive ? 'Active' : 'Inactive'}
                            </Text>
                          </TouchableOpacity>

                          <View style={{ flexDirection: 'row', gap: 8 }}>
                            <TouchableOpacity 
                              style={[styles.addButton, { backgroundColor: '#34C759', flex: 1, padding: 10, marginTop: 0 }]} 
                              onPress={() => handleUpdateProject(p.id)}
                            >
                              <Text style={styles.addButtonText}>{t('saveChanges') || 'Save Changes'}</Text>
                            </TouchableOpacity>
                            <TouchableOpacity 
                              style={[styles.addButton, { backgroundColor: '#8E8E93', flex: 1, padding: 10, marginTop: 0 }]} 
                              onPress={() => setEditingProjectId(null)}
                            >
                              <Text style={styles.addButtonText}>{t('cancel') || 'Cancel'}</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      ) : (
                        /* --- حالت نمایش معمولی پروژه --- */
                        <View>
                          <View style={styles.projectInfoRow}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                              <Text style={styles.projectName}>🔹 {p.name}</Text>
                              <Text style={{ 
                                fontSize: 10, 
                                color: p.isActive ? '#34C759' : '#FF3B30', 
                                fontWeight: 'bold',
                                backgroundColor: p.isActive ? '#E8F8ED' : '#FDE8E8',
                                paddingHorizontal: 6,
                                paddingVertical: 2,
                                borderRadius: 4
                              }}>
                                {p.isActive ? 'Active' : 'Inactive'}
                              </Text>
                            </View>

                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                              <Text style={styles.projectTimeBadge}>
                                ⏱️ {formatWorkTime(p.totalMinutes)}
                              </Text>
                              <TouchableOpacity 
                                onPress={() => {
                                  setEditingProjectId(p.id);
                                  setEditProjectName(p.name);
                                  setEditProjectDesc(p.description || '');
                                  setEditProjectIsActive(p.isActive);
                                }}
                              >
                                <Text style={{ fontSize: 13, color: '#007AFF', fontWeight: '600' }}>{t('edit')}</Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                          {p.description ? <Text style={styles.projectDesc}>{p.description}</Text> : null}
                        </View>
                      )}
                    </View>
                  ))
                )}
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
  scrollContent: { padding: 20 },
  headerTitle: { fontSize: 22, fontWeight: 'bold', color: '#1C1C1E' },
  subtitle: { fontSize: 13, color: '#8E8E93', marginBottom: 20 },
  card: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#1C1C1E', marginBottom: 12 },
  label: { fontSize: 12, fontWeight: '600', color: '#8E8E93', marginBottom: 6 },
  chipsRow: { flexDirection: 'row', marginBottom: 12 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#F2F2F7', borderRadius: 8, marginRight: 8, borderWidth: 1, borderColor: '#E5E5EA' },
  selectedChip: { backgroundColor: '#007AFF', borderColor: '#007AFF' },
  chipText: { fontSize: 13, color: '#333333', fontWeight: '500' },
  selectedChipText: { color: '#FFFFFF', fontWeight: 'bold' },
  input: {
    backgroundColor: '#F2F2F7',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    fontSize: 14,
    color: '#1C1C1E',
    marginBottom: 10,
  },
  addButton: {
    backgroundColor: '#007AFF',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 5,
  },
  addButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: 'bold' },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#1C1C1E', marginBottom: 12 },
  emptyText: { color: '#8E8E93', fontSize: 13, fontStyle: 'italic' },
  clientCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  clientNameHeader: { fontSize: 16, fontWeight: 'bold', color: '#007AFF', marginBottom: 4 },
  clientDetail: { fontSize: 12, color: '#666666', marginBottom: 2 },
  projectsContainer: { marginTop: 10, borderTopWidth: 1, borderTopColor: '#E5E5EA', paddingTop: 8 },
  projectsHeader: { fontSize: 13, fontWeight: '600', color: '#1C1C1E', marginBottom: 4 },
  noProjectsText: { fontSize: 12, color: '#8E8E93', fontStyle: 'italic' },
  projectRow: { paddingVertical: 6, paddingLeft: 4, borderBottomWidth: 0.5, borderBottomColor: '#E5E5EA' },
  projectInfoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  projectName: { fontSize: 13, fontWeight: '600', color: '#333333' },
  projectTimeBadge: { fontSize: 11, fontWeight: '600', color: '#007AFF', backgroundColor: '#E1F5FE', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  projectDesc: { fontSize: 11, color: '#8E8E93', paddingLeft: 16, marginTop: 2 },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#fff',
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ff3b30',
    marginBottom: 10,
  },
  errorText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
});