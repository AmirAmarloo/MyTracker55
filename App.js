import React, { useState, useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { View, Text, TouchableOpacity, StyleSheet, Platform, StatusBar, Modal, FlatList } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useProfileStore } from './src/state/useProfileStore';
import { useProjectStore } from './src/state/useProjectStore'; 
import { useLanguageStore } from './src/state/useLanguageStore';
import { API_BASE_URL } from './src/utils/config';

import ActivationScanScreen from './src/screens/ActivationScanScreen';
import RegisterCompanyScreen from './src/screens/RegisterCompanyScreen';
import LoginScreen from './src/screens/LoginScreen';
import TimerPage from './src/screens/TimerPage'; 
import DailyLogPage from './src/screens/DailyLogPage';
import AdminReportsPage from './src/screens/AdminReportsPage';
import AdminApprovalPage from './src/screens/AdminApprovalPage';
import ProjectPage from './src/screens/ProjectsPage';
import ManualEntryPage from './src/screens/ManualEntryPage';
import AdminUsersPage from './src/screens/AdminUsersPage';

const Tab = createBottomTabNavigator();
const AuthStack = createNativeStackNavigator();

function MainTabNavigator() {
  const role = useProfileStore((state) => state.role);
  const projects = useProjectStore((state) => state.projects);

  const initialRoute = (role === 'admin' && (!projects || projects.length === 0)) ? 'Projects' : 'Timer';

  return (
    <Tab.Navigator
      initialRouteName={initialRoute}
      screenOptions={({ route }) => ({
        tabBarIcon: ({ color, size }) => {
          let iconName = 'time-outline';

          if (route.name === 'Timer') iconName = 'time-outline';
          else if (route.name === 'Logs') iconName = 'list-outline';
          else if (route.name === 'Reports') iconName = 'bar-chart-outline';
          else if (route.name === 'Projects') iconName = 'folder-open-outline'; 
          else if (route.name === 'Approvals') iconName = 'checkmark-done-circle-outline';
          else if (route.name === 'ManualEntry') iconName = 'create-outline'; 
          else if (route.name === 'Users') iconName = 'people-outline';  

          return <Ionicons name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: '#007AFF',
        tabBarInactiveTintColor: 'gray',
      })}
    >
      <Tab.Screen name="Timer" component={TimerPage} />
      <Tab.Screen name="Logs" component={DailyLogPage} options={{ headerShown: false }} />
      <Tab.Screen name="ManualEntry" component={ManualEntryPage} options={{ headerShown: false }} />
      {role === 'admin' && <Tab.Screen name="Reports" component={AdminReportsPage} options={{ title: 'Admin Reports' }} />}
      {role === 'admin' && <Tab.Screen name="Projects" component={ProjectPage} options={{ title: 'Projects' }} />}
      {role === 'admin' && <Tab.Screen name="Approvals" component={AdminApprovalPage} options={{ title: 'Approvals' }} />}
      {role === 'admin' && <Tab.Screen name="Users" component={AdminUsersPage} options={{ title: 'Users' }} />}
    </Tab.Navigator>
  );
}

// 🌟 نوار بالای صفحه با استفاده از Insets برای جلوگیری از رفتن زیر ساعت گوشی
function GlobalHeaderBar() {
  const insets = useSafeAreaInsets(); // 👈 گرفتن ارتفاع دقیق فضای امن بالا
  const { locale, setLocale } = useLanguageStore();
  const [modalVisible, setModalVisible] = useState(false);
  const companyName = useProfileStore((state) => state.companyName);
  const tenantSchema = useProfileStore((state) => state.tenantSchema);
  const profileStatus = useProfileStore((state) => state.profileStatus);

  useEffect(() => {
    if (profileStatus === 'active' && tenantSchema && !companyName) {
      fetch(`${API_BASE_URL}/auth/company-info?tenantSchema=${tenantSchema}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.companyName) {
            useProfileStore.setState({ companyName: data.companyName });
          }
        })
        .catch(() => {});
    }
  }, [profileStatus, tenantSchema, companyName]);

  //console.log("GlobalHeaderBar: companyName =", companyName); // Debugging line

  const languages = [
    { code: 'de', label: '🇩🇪 Deutsch' },
    { code: 'en', label: '🇬🇧 English' },
  ];

  const currentLangLabel = languages.find(l => l.code === locale)?.label || '🌐 Language';

  return (
    <View style={[styles.globalHeaderBar, { paddingTop: insets.top, height: 54 + insets.top }]}>
      <View style={{ flex: 1, paddingRight: 8 }}>
        {/*<Text style={styles.brandTitle}>⏱️ TimeTracker</Text>*/}
        {companyName ? (
          <Text style={styles.companySubtitle} numberOfLines={1}>
            🏢 {companyName}
          </Text>
        ) : null}
      </View>

      <TouchableOpacity
        style={styles.comboboxButton}
        onPress={() => setModalVisible(true)}
      >
        <Text style={styles.comboboxButtonText}>{currentLangLabel} ▼</Text>
      </TouchableOpacity>

      <Modal visible={modalVisible} transparent animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setModalVisible(false)}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Select Language / Sprache wählen</Text>
            <FlatList
              data={languages}
              keyExtractor={(item) => item.code}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.langOption, item.code === locale && styles.selectedLangOption]}
                  onPress={() => {
                    setLocale(item.code);
                    setModalVisible(false);
                  }}
                >
                  <Text style={[styles.langOptionText, item.code === locale && styles.selectedLangText]}>
                    {item.label}
                  </Text>
                  {item.code === locale && <Text style={styles.checkmark}>✓</Text>}
                </TouchableOpacity>
              )}
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

export default function App() {
  const profileStatus = useProfileStore((state) => state.profileStatus);

  return (
    <SafeAreaProvider>
      <View style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        {/* 🌟 قرار گرفتن هدر و منوی زبان در بالاترین سطح برای دسترسی در صفحه Login */}
        <GlobalHeaderBar />
        <NavigationContainer>
          {profileStatus === 'active' ? (
            <View style={{ flex: 1 }}>
              <MainTabNavigator />
            </View>
          ) : (
            <AuthStack.Navigator initialRouteName="Login" screenOptions={{ headerShown: false }}>
              <AuthStack.Screen name="Login" component={LoginScreen} />
              <AuthStack.Screen name="RegisterCompany" component={RegisterCompanyScreen} />
              <AuthStack.Screen name="ActivationScan" component={ActivationScanScreen} />
            </AuthStack.Navigator>
          )}
        </NavigationContainer>
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  mainContainer: {
    flex: 1,
    backgroundColor: '#F2F2F7',
  },
  globalHeaderBar: {
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 8, // فاصله پایین هدر برای زیبایی
    borderBottomWidth: 1,
    borderBottomColor: '#C7C7CC',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 3,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  brandTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1C1C1E',
  },
  comboboxButton: {
    backgroundColor: '#F2F2F7',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#C7C7CC',
    flexDirection: 'row',
    alignItems: 'center',
  },
  comboboxButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    width: '80%',
    padding: 20,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 5,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    marginBottom: 15,
    color: '#1C1C1E',
    textAlign: 'center',
  },
  langOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5EA',
  },
  selectedLangOption: {
    backgroundColor: '#F0F8FF',
    borderRadius: 8,
  },
  langOptionText: {
    fontSize: 15,
    color: '#3A3A3C',
  },
  selectedLangText: {
    fontWeight: 'bold',
    color: '#007AFF',
  },
  checkmark: {
    color: '#007AFF',
    fontWeight: 'bold',
    fontSize: 16,
  },
  companySubtitle: {
    fontSize: 15,
    color: '#6E6E73',
    fontWeight: '600',
    marginTop: 1,
    maxWidth: 180,
  },
});