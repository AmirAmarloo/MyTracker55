import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator, ScrollView, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useTimeStore } from '../state/useTimeStore';
import { useProfileStore } from '../state/useProfileStore';
import { formatDurationHHMM } from '../helpers/timeFormatter';
import { API_BASE_URL } from '../utils/config';
import { useLanguageStore } from '../state/useLanguageStore';

export default function AdminReportsPage() {
  const entries = useTimeStore((state) => state.entries);
  const syncWithBackend = useTimeStore((state) => state.syncWithBackend);
  const clientName = useProfileStore((state) => state.clientName);
  const tenantSchema = useProfileStore((state) => state.tenantSchema);
  const { t, locale, setLocale, loadLocale } = useLanguageStore();
  

  const [isLoading, setIsLoading] = useState(false);
  const [dbReport, setDbReport] = useState<any>(null);

  const currentDate = new Date();
  const [selectedYear, setSelectedYear] = useState<number>(currentDate.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(currentDate.getMonth() + 1);

  const unSyncedEntries = entries.filter((e) => !e.synced);
  const unSyncedCount = unSyncedEntries.length;

  const [showMonthSelector, setShowMonthSelector] = useState(false);
  const monthsList = [
    { id: 1, name: 'Jan' }, { id: 2, name: 'Feb' }, { id: 3, name: 'Mar' },
    { id: 4, name: 'Apr' }, { id: 5, name: 'May' }, { id: 6, name: 'Jun' },
    { id: 7, name: 'Jul' }, { id: 8, name: 'Aug' }, { id: 9, name: 'Sep' },
    { id: 10, name: 'Oct' }, { id: 11, name: 'Nov' }, { id: 12, name: 'Dec' },
  ];

  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchMonthlyReport(), fetchProjectReport()]);
    setRefreshing(false);
  };

  const approvedMinutes = dbReport?.entries
    ?.filter((e: any) => e.includeInReports !== false && e.approvalStatus === 'approved')
    ?.reduce((sum: number, entry: any) => sum + (entry.durationMinutes || 0), 0) || 0;

  const unapprovedMinutes = dbReport?.entries
    ?.filter((e: any) => e.includeInReports !== false && e.approvalStatus === 'pending')
    ?.reduce((sum: number, entry: any) => sum + (entry.durationMinutes || 0), 0) || 0;

  const unofficialMinutes = dbReport?.entries
    ?.filter((e: any) => e.includeInReports === false)
    ?.reduce((sum: number, entry: any) => sum + (entry.durationMinutes || 0), 0) || 0;


  const fetchMonthlyReport = async () => {
    if (!tenantSchema) return;
    setIsLoading(true);
    try {
      const response = await fetch(
        `${API_BASE_URL}/admin/monthly-report?tenantSchema=${tenantSchema}&year=${selectedYear}&month=${selectedMonth}`
      );
      if (response.ok) {
        const data = await response.json();
        setDbReport(data);
      }
    } catch (e) {
      console.error('Failed to fetch monthly report from DB:', e);
    }
    setIsLoading(false);
  };

  const [projectReports, setProjectReports] = useState<any[]>([]);

  const fetchProjectReport = async () => {
    if (!tenantSchema) return;
    try {
      const response = await fetch(
        `${API_BASE_URL}/reports/by-project?tenantSchema=${tenantSchema}&year=${selectedYear}&month=${selectedMonth}`
      );
      if (response.ok) {
        const data = await response.json();
        setProjectReports(data.report || []);
      }
    } catch (e) {
      console.error('Failed to fetch project report:', e);
    }
  };

  // 1. پاکسازی رکوردهای تکراری احتمالی از سرور
  const uniqueProjectReports = projectReports.filter(
    (item, index, self) =>
      index === self.findIndex((t) => t.projectId === item.projectId)
  );

  
  

  useEffect(() => {
    fetchMonthlyReport();
    fetchProjectReport();
  }, [selectedYear, selectedMonth, tenantSchema]);



  
  const handleSync = async () => {
    if (unSyncedCount === 0) {
      Alert.alert('Sync Status', 'All entries are already synced to the database.');
      console.log("Entries from server:", dbReport?.entries);

      return;
    }

    await syncWithBackend();
    Alert.alert('Sync Complete', 'Data successfully saved to PostgreSQL database!');
    fetchMonthlyReport(); 
  };

  const handleExportCSV = async () => {
    if (!dbReport || (dbReport.entries?.length === 0 && dbReport.absences?.length === 0)) {
      Alert.alert('No Data', 'There are no recorded time entries for this month to export.');
      return;
    }

    try {
      let csvContent = 'Type,Date,Client,Project,Start Time,End Time,Duration (Minutes),Note/Status\n';

      dbReport.entries.forEach((item: any) => {
        const entryDate = new Date(parseInt(item.startTime)).toLocaleDateString('de-DE');
        const startTimeStr = new Date(parseInt(item.startTime)).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
        const endTimeStr = item.endTime ? new Date(parseInt(item.endTime)).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : 'N/A';
        const durationMin = item.durationMinutes || 0;

        const cleanClient = (item.clientName || clientName || 'General').replace(/,/g, ' ');
        const cleanProject = (item.projectName || 'Project').replace(/,/g, ' ');

        csvContent += `"Work","${entryDate}","${cleanClient}","${cleanProject}","${startTimeStr}","${endTimeStr}",${durationMin},"Synced"\n`;
      });

      dbReport.absences.forEach((abs: any) => {
        csvContent += `"Absence","${abs.startDate} to ${abs.endDate}","-","-","-","-",0,"${abs.absenceType.toUpperCase()}"\n`;
      });

      const fileName = `MonthlyAuditReport_${selectedYear}_${selectedMonth}.csv`;
      const fileUri = `${FileSystem.documentDirectory}${fileName}`;

      await FileSystem.writeAsStringAsync(fileUri, csvContent, {
        encoding: FileSystem.EncodingType.UTF8,
      });

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'text/csv',
          dialogTitle: 'Export Monthly Audit Report',
          UTI: 'public.comma-separated-values-text',
        });
      } else {
        Alert.alert('Export Success', `File saved to: ${fileUri}`);
      }
    } catch (error: any) {
      Alert.alert('Export Error', error.message || 'Failed to generate CSV report.');
    }
  };


// 2. گروه‌بندی روی داده‌های کاملاً یکتا
  const groupedByClient = uniqueProjectReports.reduce((acc: any, curr: any) => {
    const client = curr.clientName || 'General / Unassigned';
    if (!acc[client]) {
      acc[client] = {
        clientName: client,
        totalClientMinutes: 0,
        projects: []
      };
    }
    acc[client].totalClientMinutes += curr.totalMinutes;
    acc[client].projects.push(curr);
    return acc;
  }, {});

  const clientGroups = Object.values(groupedByClient);

  // محاسبه مجموع زمان کارکرد ماه (رکوردهای تایید شده)
  const totalMonthMinutes = dbReport?.entries?.reduce(
    (sum: number, entry: any) => sum + (entry.durationMinutes || 0),
    0
  ) || 0;
        
  
  const [showDetailed, setShowDetailed] = useState(false);

  const handleExportDATEV = async () => {
    if (!tenantSchema) return;

    try {
      const url = `${API_BASE_URL}/admin/export-datev?tenantSchema=${tenantSchema}&year=${selectedYear}&month=${selectedMonth}`;
      
      const fileUri = `${FileSystem.documentDirectory}DATEV_Report_${selectedYear}_${selectedMonth}.csv`;
      
      // دانلود مستقیم فایل از سرور
      const downloadResult = await FileSystem.downloadAsync(url, fileUri);

      if (downloadResult.status === 200) {
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(downloadResult.uri, {
            mimeType: 'text/csv',
            dialogTitle: 'Export DATEV Report for Steuerberater',
            UTI: 'public.comma-separated-values-text',
          });
        } else {
          Alert.alert('Success', `DATEV report saved to: ${downloadResult.uri}`);
        }
      } else {
        Alert.alert('Error', 'Failed to generate DATEV report from server.');
      }
    } catch (error: any) {
      Alert.alert('Export Error', error.message || 'Failed to download DATEV report.');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView 
        contentContainerStyle={{ paddingBottom: 30 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#007AFF" />
        }
      >
        <View style={styles.header}>
          <Text style={styles.companyTitle}>{clientName || 'Tenant Account'}</Text>
          <Text style={styles.badge}>ADMIN DASHBOARD & AUDIT</Text>
        </View>

        {/* انتخابگر ماه و سال */}
        {/* انتخابگر ماه و سال با قابلیت انتخاب مستقیم */}
        <View style={styles.filterCard}>
          <Text style={styles.filterLabel}>{t('reportPeriodYear')} {selectedYear}):</Text>
          <View style={styles.periodSelector}>
            <TouchableOpacity
              style={styles.periodButton}
              onPress={() => setSelectedYear(selectedYear - 1)}
            >
              <Text style={styles.periodArrow}>◀ {selectedYear - 1}</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => setShowMonthSelector(!showMonthSelector)}>
              <Text style={[styles.periodText, { color: '#007AFF', textDecorationLine: 'underline' }]}>
                Month: {selectedMonth.toString().padStart(2, '0')} / {selectedYear} 🔽
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.periodButton}
              onPress={() => setSelectedYear(selectedYear + 1)}
            >
              <Text style={styles.periodArrow}>{selectedYear + 1} ▶</Text>
            </TouchableOpacity>
          </View>

          {/* گرید انتخاب مستقیم ماه */}
          {showMonthSelector && (
            <View style={styles.monthsGridContainer}>
              {monthsList.map((m) => (
                <TouchableOpacity
                  key={m.id}
                  style={[
                    styles.monthGridItem,
                    selectedMonth === m.id && styles.monthGridItemActive
                  ]}
                  onPress={() => {
                    setSelectedMonth(m.id);
                    setShowMonthSelector(false);
                  }}
                >
                  <Text style={[styles.monthGridText, selectedMonth === m.id && { color: '#fff' }]}>
                    {m.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* ردیف دو باکس آماری: Month Work Time (تایید شده) و Unapproved Work Time (تایید نشده) */}
        <View style={styles.statsRow}>
          <View style={[styles.summaryCard, { backgroundColor: '#34C759' }]}>
            <Text style={styles.cardTitle}>{t('monthWorkTime')} ({t('approved')})</Text>
            <Text style={styles.statValue}>{formatDurationHHMM(approvedMinutes)}</Text>
          </View>

          <View style={[styles.summaryCard, { backgroundColor: '#FF9500' }]}>
            <Text style={styles.cardTitle}>{t('monthWorkTime')} ({t('rejected')})</Text>
            <Text style={styles.statValue}>{formatDurationHHMM(unapprovedMinutes)}</Text>
          </View>
        </View>

        <View style={[styles.summaryCard, { backgroundColor: '#5856D6' }]}>
            <Text style={styles.cardTitle}>{t('unofficialTime')}</Text>
            <Text style={styles.statValue}>{formatDurationHHMM(unofficialMinutes)}</Text>
        </View>

        {isLoading ? (
          <ActivityIndicator size="large" color="#007AFF" style={{ marginVertical: 20 }} />
        ) : (
          <View style={styles.dbInfoContainer}>
            <Text style={styles.dbInfoText}>
              📁 {t('databaseRecords')}: {dbReport?.totalEntriesCount || 0} {t('entries')}, {dbReport?.absences?.length || 0} {t('absencesfound')}.
            </Text>
          </View>
        )}

        {/* باکس کوچک‌تر و منتقل‌شده به پایین برای رکوردهای Unsync */}
        <View style={styles.unsyncContainer}>
          <View style={styles.unsyncHeaderRow}>
            <Text style={styles.unsyncTitle}>{t('unsyncedLocalEntries')}</Text>
            <Text style={styles.unsyncBadgeCount}>{unSyncedCount} Pending</Text>
          </View>
          {unSyncedCount > 0 ? (
            <Text style={styles.unsyncSubtitle}>
              {t('youhave')} {unSyncedCount} {t('localtimerecord')}
            </Text>
          ) : (
            <Text style={styles.unsyncSubtitle}>{t('Alllocalentriesarefullysynchronized')}</Text>
          )}
        </View>

        <View style={styles.section}>
          <TouchableOpacity style={styles.syncButton} onPress={handleSync}>
            <Text style={styles.syncButtonText}>☁️ {t('syncEntriestoDatabase')}</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionButton} onPress={handleExportCSV}>
            <Text style={styles.actionButtonText}>📊 {t('exportMonthlyAuditReport')}</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionButton} onPress={handleExportDATEV}>
            <Text style={styles.actionButtonText}>📁 {t('exportDATEVReport')}</Text>
          </TouchableOpacity>
        </View>



{/* بخش هدر و دکمه نمایش جزئیات */}
        <View style={styles.sectionHeaderContainer}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View>
              <Text style={styles.sectionMainTitle}>📁 {t('clientProjectBreakdown')}</Text>
              <Text style={styles.sectionSubTitle}>{t('groupedclientwithtotalhours')}</Text>
            </View>
            <TouchableOpacity 
              style={[styles.toggleButton, showDetailed && styles.toggleButtonActive]} 
              onPress={() => setShowDetailed(!showDetailed)}
            >
              <Text style={[styles.toggleButtonText, showDetailed && styles.toggleButtonTextActive]}>
                {showDetailed ? t('hideDetailed') : t('showDetailed')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {isLoading ? (
          <ActivityIndicator size="large" color="#007AFF" style={{ marginVertical: 20 }} />
        ) : clientGroups.length === 0 ? (
          <View style={styles.emptyCardBox}>
            <Text style={styles.emptyCardText}>No project hours recorded for this period.</Text>
          </View>
        ) : (
          clientGroups.map((group: any, groupIndex: number) => {
            const uniqueClientKey = `client-${group.clientName || 'gen'}-${groupIndex}`;

            return (
              <View key={uniqueClientKey} style={styles.clientGroupContainer}>
                {/* هدر کارفرما همراه با جمع کل ساعت‌هایش (همیشه نمایش داده می‌شود) */}
                <View style={styles.clientGroupHeader}>
                  <Text style={styles.clientGroupTitle}>🏢 {group.clientName}</Text>
                  <View style={styles.clientTotalBadge}>
                    <Text style={styles.clientTotalBadgeText}>
                      {t('total')}: {formatDurationHHMM(group.totalClientMinutes)}
                    </Text>
                  </View>
                </View>

                {/* لیست پروژه‌ها تنها زمانی نمایش داده می‌شود که showDetailed فعال باشد */}
                {showDetailed && group.projects.map((pr: any, projectIndex: number) => {
                  const safeKey = `proj-${pr.projectId || 'id'}-${groupIndex}-${projectIndex}`;
                  
                  return (
                    <View key={safeKey} style={styles.modernProjectCard}>
                      <View style={styles.cardTopRow}>
                        <Text style={styles.modernProjectName}>🔹 {pr.projectName}</Text>
                        <View style={[styles.statusBadge, { backgroundColor: pr.isActive ? '#E8F8ED' : '#FDE8E8' }]}>
                          <Text style={[styles.statusBadgeText, { color: pr.isActive ? '#34C759' : '#FF3B30' }]}>
                            {pr.isActive ? 'Active' : 'Inactive'}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.cardBottomRow}>
                        <View style={styles.statMiniBox}>
                          <Text style={styles.statMiniLabel}>{t('projectTime')}</Text>
                          <Text style={styles.statMiniValue}>{formatDurationHHMM(pr.totalMinutes)}</Text>
                        </View>
                        <View style={styles.statMiniBox}>
                          <Text style={styles.statMiniLabel}>{t('Sessions')}</Text>
                          <Text style={styles.statMiniValue}>{pr.totalEntries} entries</Text>
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            );
          })
        )}


      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8F9FA', padding: 16 },
  header: { marginBottom: 16, alignItems: 'flex-start' },
  companyTitle: { fontSize: 24, fontWeight: '800', color: '#1C1C1E', letterSpacing: -0.5 },
  badge: { fontSize: 11, fontWeight: '700', color: '#007AFF', marginTop: 2, letterSpacing: 0.5 },
  
  filterCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E5E5EA',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.02,
    shadowRadius: 4,
    elevation: 1,
  },
  filterLabel: { fontSize: 11, fontWeight: '700', color: '#8E8E93', marginBottom: 10, textTransform: 'uppercase' },
  periodSelector: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  periodButton: { paddingVertical: 8, paddingHorizontal: 12, backgroundColor: '#F2F2F7', borderRadius: 10 },
  periodArrow: { fontSize: 13, fontWeight: '600', color: '#007AFF' },
  periodText: { fontSize: 15, fontWeight: '700', color: '#1C1C1E' },
  
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  summaryCard: {
    flex: 1,
    padding: 14,
    borderRadius: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  cardTitle: { fontSize: 11, color: 'rgba(255,255,255,0.9)', fontWeight: '700' },
  statValue: { fontSize: 18, fontWeight: '800', color: '#fff', marginTop: 4 },
  
  dbInfoContainer: { paddingVertical: 6, marginBottom: 12, paddingHorizontal: 4 },
  dbInfoText: { fontSize: 13, color: '#666', fontStyle: 'italic' },
  
  unsyncContainer: {
    backgroundColor: '#FFF9E6',
    borderColor: '#FFE082',
    borderWidth: 1,
    padding: 14,
    borderRadius: 14,
    marginBottom: 16,
  },
  unsyncHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  unsyncTitle: { fontSize: 13, fontWeight: '700', color: '#8F6B00' },
  unsyncBadgeCount: { fontSize: 11, fontWeight: '700', color: '#fff', backgroundColor: '#B78103', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  unsyncSubtitle: { fontSize: 12, color: '#8F6B00', opacity: 0.9 },
  
  section: { marginTop: 4, marginBottom: 20, gap: 10 },
  syncButton: {
    backgroundColor: '#34C759',
    padding: 16,
    borderRadius: 14,
    alignItems: 'center',
    shadowColor: '#34C759',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  syncButtonText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  actionButton: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#007AFF',
    alignItems: 'center',
  },
  actionButtonText: { fontSize: 15, fontWeight: '700', color: '#007AFF' },

  monthsGridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E5E5EA',
  },
  monthGridItem: {
    width: '22%',
    paddingVertical: 10,
    backgroundColor: '#F2F2F7',
    borderRadius: 10,
    alignItems: 'center',
  },
  monthGridItemActive: {
    backgroundColor: '#007AFF',
  },
  monthGridText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  
  clientGroupContainer: {
    marginBottom: 20,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E5E5EA',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.02,
    shadowRadius: 3,
    elevation: 1,
  },
  clientGroupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F2F2F7',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    marginBottom: 10,
  },
  clientGroupTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1C1C1E',
  },
  clientTotalBadge: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  clientTotalBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#fff',
  },
  
  sectionHeaderContainer: {
    marginTop: 10,
    marginBottom: 12,
    paddingBottom: 4,
  },
  sectionMainTitle: { fontSize: 15, fontWeight: '800', color: '#1C1C1E' },
  sectionSubTitle: { fontSize: 12, color: '#8E8E93', marginTop: 2 },
  
  emptyCardBox: {
    backgroundColor: '#FFFFFF',
    padding: 24,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E5EA',
    marginBottom: 15,
  },
  emptyCardText: { color: '#8E8E93', fontSize: 13, fontStyle: 'italic' },
  
  modernProjectCard: {
    backgroundColor: '#FAFAFC',
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E5E5EA',
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  modernProjectName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  cardBottomRow: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 8,
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#EFEFF4',
  },
  statMiniBox: {
    flex: 1,
    alignItems: 'center',
  },
  statMiniLabel: {
    fontSize: 11,
    color: '#8E8E93',
    marginBottom: 2,
    fontWeight: '600',
  },
  statMiniValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#007AFF',
  },
  toggleButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F2F2F7',
    borderWidth: 1,
    borderColor: '#E5E5EA',
  },
  toggleButtonActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  toggleButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#007AFF',
  },
  toggleButtonTextActive: {
    color: '#FFFFFF',
  },
});