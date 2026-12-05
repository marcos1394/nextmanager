import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    FlatList,
    StatusBar,
    TouchableOpacity,
    ActivityIndicator,
    RefreshControl,
    ScrollView,
    Animated,
    Dimensions
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { getDashboardTurnos } from '../services/api';

const { width } = Dimensions.get('window');

// ------------------------------------------------------------------
// --- FORMATEADORES ---
// ------------------------------------------------------------------
const formatMoney = (val) => {
    return '$' + Number(val || 0).toLocaleString('es-MX', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    });
};

const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    try {
        const d = new Date(dateStr);
        return d.toLocaleString('es-MX', {
            day: '2-digit',
            month: '2-digit',
            year: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
        });
    } catch (e) {
        return dateStr;
    }
};

// ------------------------------------------------------------------
// --- COMPONENTE PRINCIPAL ---
// ------------------------------------------------------------------
const TurnosScreen = ({ navigation }) => {
    const { user } = useAuth();
    const restaurantId = user?.restaurants?.[0]?.id;

    const [activeTab, setActiveTab] = useState('actual'); // 'actual' | 'historial'
    const [data, setData] = useState({
        turno_actual: null,
        historial: {
            resumen_rango: {
                turnos_cerrados: 0,
                ventas_rango: 0,
                cuentas_rango: 0,
                propinas_rango: 0
            },
            turnos: []
        }
    });

    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [isLive, setIsLive] = useState(true);

    const pulseAnim = useRef(new Animated.Value(1)).current;

    useEffect(() => {
        if (isLive) {
            const loop = Animated.loop(
                Animated.sequence([
                    Animated.timing(pulseAnim, { toValue: 1.25, duration: 900, useNativeDriver: true }),
                    Animated.timing(pulseAnim, { toValue: 1, duration: 900, useNativeDriver: true })
                ])
            );
            loop.start();
            return () => loop.stop();
        }
    }, [isLive]);

    const loadTurnos = useCallback(async (silent = false) => {
        if (!restaurantId) {
            setIsLoading(false);
            return;
        }

        try {
            const res = await getDashboardTurnos(restaurantId);
            if (res.data?.success && res.data?.data) {
                setData(res.data.data);
            }
        } catch (error) {
            console.error('[Turnos] Error cargando datos:', error.message);
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    }, [restaurantId]);

    useFocusEffect(
        useCallback(() => {
            loadTurnos();
            let interval;
            if (isLive && restaurantId) {
                interval = setInterval(() => loadTurnos(true), 12000);
            }
            return () => {
                if (interval) clearInterval(interval);
            };
        }, [isLive, restaurantId, loadTurnos])
    );

    const onRefresh = () => {
        setIsRefreshing(true);
        loadTurnos();
    };

    const actual = data.turno_actual || {};
    const hist = data.historial || { resumen_rango: {}, turnos: [] };
    const resumenRango = hist.resumen_rango || {};
    const turnosHistorial = hist.turnos || [];

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <StatusBar barStyle="light-content" backgroundColor="#0B0F19" />

            {/* TOP HEADER */}
            <View style={styles.header}>
                <View>
                    <Text style={styles.headerTitle}>Turnos</Text>
                    <Text style={styles.headerSubtitle}>Operación por turno</Text>
                </View>

                <View style={styles.headerActions}>
                    <TouchableOpacity onPress={onRefresh} style={styles.refreshBtn}>
                        <Feather name="rotate-cw" size={15} color="#10B981" />
                        <Text style={styles.refreshBtnText}>Actualizar</Text>
                    </TouchableOpacity>

                    <TouchableOpacity onPress={() => setIsLive(!isLive)} style={styles.liveBadge}>
                        <Animated.View
                            style={[
                                styles.liveDot,
                                {
                                    transform: [{ scale: pulseAnim }],
                                    backgroundColor: isLive ? '#10B981' : '#64748B'
                                }
                            ]}
                        />
                        <Text style={[styles.liveBadgeText, { color: isLive ? '#10B981' : '#64748B' }]}>
                            {isLive ? 'VIVO' : 'PAUSA'}
                        </Text>
                    </TouchableOpacity>
                </View>
            </View>

            {/* SELECTOR DE PESTAÑAS */}
            <View style={styles.tabsContainer}>
                <TouchableOpacity
                    style={[styles.tabButton, activeTab === 'actual' && styles.tabButtonActive]}
                    onPress={() => setActiveTab('actual')}
                >
                    <Text style={[styles.tabText, activeTab === 'actual' && styles.tabTextActive]}>
                        Turno actual
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={[styles.tabButton, activeTab === 'historial' && styles.tabButtonActive]}
                    onPress={() => setActiveTab('historial')}
                >
                    <Text style={[styles.tabText, activeTab === 'historial' && styles.tabTextActive]}>
                        Historial ({turnosHistorial.length})
                    </Text>
                </TouchableOpacity>
            </View>

            {isLoading && !isRefreshing ? (
                <View style={styles.centerContainer}>
                    <ActivityIndicator size="large" color="#10B981" />
                    <Text style={styles.loadingText}>Consultando turnos en SoftRestaurant...</Text>
                </View>
            ) : activeTab === 'actual' ? (
                /* ========================================================== */
                /* TAB 1: TURNO ACTUAL (EN CURSO)                             */
                /* ========================================================== */
                <ScrollView
                    style={styles.scrollArea}
                    contentContainerStyle={styles.scrollContent}
                    refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor="#10B981" />}
                >
                    {/* BADGE DE ESTATUS & TIEMPO */}
                    <View style={styles.statusBanner}>
                        <View style={styles.statusPill}>
                            <View style={[styles.statusDot, { backgroundColor: actual.estado === 'EN CURSO' ? '#10B981' : '#F59E0B' }]} />
                            <Text style={styles.statusPillText}>{actual.estado || 'EN CURSO'}</Text>
                        </View>
                        <Text style={styles.statusDurationText}>
                            Abierto hace {actual.tiempo_abierto || '0 min'}
                        </Text>
                    </View>

                    {/* TARJETA INFORMATIVA DEL TURNO */}
                    <View style={styles.infoCard}>
                        <View style={styles.infoRow}>
                            <View style={styles.infoCol}>
                                <Text style={styles.infoLabel}>TURNO</Text>
                                <Text style={styles.infoValHighlight}>#{actual.idturno || '—'}</Text>
                            </View>
                            <View style={styles.infoCol}>
                                <Text style={styles.infoLabel}>CAJERO</Text>
                                <Text style={styles.infoVal}>{actual.cajero || 'Caja'}</Text>
                            </View>
                        </View>

                        <View style={styles.divider} />

                        <View style={styles.infoRow}>
                            <View style={styles.infoCol}>
                                <Text style={styles.infoLabel}>ID DEL TURNO</Text>
                                <Text style={styles.infoVal}>#{actual.idturno || '—'}</Text>
                            </View>
                            <View style={styles.infoCol}>
                                <Text style={styles.infoLabel}>APERTURA</Text>
                                <Text style={styles.infoValSmall}>{formatDate(actual.apertura)}</Text>
                            </View>
                        </View>
                    </View>

                    {/* KPIS FINANCIEROS DEL TURNO */}
                    <View style={styles.kpiBigCard}>
                        <Text style={styles.kpiBigNumber}>{formatMoney(actual.ventas)}</Text>
                        <Text style={styles.kpiBigLabel}>Ventas del turno</Text>
                    </View>

                    <View style={styles.kpiDualRow}>
                        <View style={styles.kpiDualCard}>
                            <Text style={styles.kpiDualNumber}>{actual.cuentas || 0}</Text>
                            <Text style={styles.kpiDualLabel}>Cuentas</Text>
                        </View>

                        <View style={styles.kpiDualCard}>
                            <Text style={styles.kpiDualNumber}>{formatMoney(actual.ticket_promedio)}</Text>
                            <Text style={styles.kpiDualLabel}>Ticket promedio</Text>
                        </View>
                    </View>

                    {actual.propinas > 0 && (
                        <View style={[styles.kpiDualCard, { marginTop: 10, width: '100%' }]}>
                            <Text style={[styles.kpiDualNumber, { color: '#FDB813' }]}>{formatMoney(actual.propinas)}</Text>
                            <Text style={styles.kpiDualLabel}>Propinas registradas</Text>
                        </View>
                    )}
                </ScrollView>
            ) : (
                /* ========================================================== */
                /* TAB 2: HISTORIAL DE TURNOS CERRADOS                       */
                /* ========================================================== */
                <FlatList
                    data={turnosHistorial}
                    keyExtractor={(item) => String(item.idturno)}
                    contentContainerStyle={styles.scrollContent}
                    refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor="#10B981" />}
                    ListHeaderComponent={
                        <>
                            {/* RESUMEN DEL RANGO */}
                            <View style={styles.rangoGrid}>
                                <View style={styles.rangoCard}>
                                    <Text style={styles.rangoValue}>{resumenRango.turnos_cerrados || 0}</Text>
                                    <Text style={styles.rangoLabel}>Turnos cerrados</Text>
                                </View>
                                <View style={styles.rangoCard}>
                                    <Text style={[styles.rangoValue, { color: '#10B981' }]}>
                                        {formatMoney(resumenRango.ventas_rango)}
                                    </Text>
                                    <Text style={styles.rangoLabel}>Ventas del rango</Text>
                                </View>
                                <View style={styles.rangoCard}>
                                    <Text style={styles.rangoValue}>{resumenRango.cuentas_rango || 0}</Text>
                                    <Text style={styles.rangoLabel}>Cuentas</Text>
                                </View>
                                <View style={styles.rangoCard}>
                                    <Text style={[styles.rangoValue, { color: '#FDB813' }]}>
                                        {formatMoney(resumenRango.propinas_rango)}
                                    </Text>
                                    <Text style={styles.rangoLabel}>Propinas</Text>
                                </View>
                            </View>

                            <View style={styles.historyListHeader}>
                                <Text style={styles.historyListTitle}>Registros de Cierre</Text>
                                <Text style={styles.historyListSubtitle}>SoftRestaurant Histórico</Text>
                            </View>
                        </>
                    }
                    ListEmptyComponent={
                        <View style={styles.emptyContainer}>
                            <MaterialCommunityIcons name="history" size={50} color="#334155" />
                            <Text style={styles.emptyText}>No hay turnos anteriores registrados.</Text>
                        </View>
                    }
                    renderItem={({ item }) => (
                        <View style={styles.historyCard}>
                            {/* Fila Superior: Folio de Turno, Cajero y Venta */}
                            <View style={styles.historyTopRow}>
                                <View style={styles.historyIdBox}>
                                    <View style={styles.shiftBadge}>
                                        <Text style={styles.shiftBadgeText}>#{item.idturno}</Text>
                                    </View>
                                    <View>
                                        <Text style={styles.historyCajero}>{item.cajero}</Text>
                                        <Text style={styles.historyCuentas}>{item.cuentas} cuentas</Text>
                                    </View>
                                </View>

                                <View style={{ alignItems: 'flex-end' }}>
                                    <Text style={styles.historyVentas}>{formatMoney(item.ventas)}</Text>
                                    {item.propinas > 0 ? (
                                        <Text style={styles.historyPropinas}>Prop. {formatMoney(item.propinas)}</Text>
                                    ) : null}
                                </View>
                            </View>

                            <View style={styles.cardDivider} />

                            {/* Fila Inferior: Horarios de Apertura y Cierre */}
                            <View style={styles.historyDatesRow}>
                                <View style={styles.dateCol}>
                                    <Text style={styles.dateLabel}>APERTURA</Text>
                                    <Text style={styles.dateVal}>{formatDate(item.apertura)}</Text>
                                </View>
                                <Feather name="arrow-right" size={14} color="#64748B" />
                                <View style={[styles.dateCol, { alignItems: 'flex-end' }]}>
                                    <Text style={styles.dateLabel}>CIERRE</Text>
                                    <Text style={styles.dateVal}>{formatDate(item.cierre)}</Text>
                                </View>
                            </View>
                        </View>
                    )}
                />
            )}
        </SafeAreaView>
    );
};

// ------------------------------------------------------------------
// --- ESTILOS DE LA PANTALLA ---
// ------------------------------------------------------------------
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0B0F19' },
    centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    loadingText: { color: '#94A3B8', marginTop: 12, fontSize: 13 },
    scrollArea: { flex: 1 },
    scrollContent: { paddingHorizontal: 16, paddingBottom: 30 },

    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingTop: 8,
        paddingBottom: 14
    },
    headerTitle: { fontSize: 22, fontWeight: 'bold', color: '#F8FAFC' },
    headerSubtitle: { fontSize: 12, color: '#94A3B8', marginTop: 2 },
    headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },

    refreshBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        backgroundColor: '#1E293B',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 8
    },
    refreshBtnText: { fontSize: 11, color: '#10B981', fontWeight: 'bold' },
    liveBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        backgroundColor: '#1E293B',
        paddingHorizontal: 8,
        paddingVertical: 6,
        borderRadius: 8
    },
    liveDot: { width: 6, height: 6, borderRadius: 3 },
    liveBadgeText: { fontSize: 10, fontWeight: 'bold' },

    // Tabs
    tabsContainer: {
        flexDirection: 'row',
        backgroundColor: '#121826',
        borderRadius: 12,
        marginHorizontal: 16,
        padding: 4,
        marginBottom: 14
    },
    tabButton: {
        flex: 1,
        paddingVertical: 8,
        alignItems: 'center',
        borderRadius: 8
    },
    tabButtonActive: { backgroundColor: '#1E293B' },
    tabText: { fontSize: 13, color: '#64748B', fontWeight: '600' },
    tabTextActive: { color: '#F8FAFC', fontWeight: 'bold' },

    // Status Banner
    statusBanner: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: '#121826',
        borderRadius: 14,
        paddingHorizontal: 14,
        paddingVertical: 10,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.06)'
    },
    statusPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: 'rgba(16, 185, 129, 0.12)',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8
    },
    statusDot: { width: 6, height: 6, borderRadius: 3 },
    statusPillText: { fontSize: 11, fontWeight: 'bold', color: '#10B981', letterSpacing: 0.5 },
    statusDurationText: { fontSize: 12, color: '#94A3B8' },

    // Tarjeta Info Turno Actual
    infoCard: {
        backgroundColor: '#121826',
        borderRadius: 16,
        padding: 16,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.06)'
    },
    infoRow: { flexDirection: 'row', justifyContent: 'space-between' },
    infoCol: { flex: 1 },
    infoLabel: { fontSize: 10, fontWeight: 'bold', color: '#64748B', letterSpacing: 0.5 },
    infoValHighlight: { fontSize: 20, fontWeight: 'bold', color: '#38BDF8', marginTop: 2 },
    infoVal: { fontSize: 16, fontWeight: '600', color: '#F8FAFC', marginTop: 2 },
    infoValSmall: { fontSize: 12, color: '#CBD5E1', marginTop: 4 },
    divider: { height: 1, backgroundColor: 'rgba(255,255,255,0.04)', marginVertical: 12 },

    // KPIs Turno Actual
    kpiBigCard: {
        backgroundColor: '#121826',
        borderRadius: 16,
        padding: 20,
        alignItems: 'center',
        marginBottom: 10,
        borderWidth: 1,
        borderColor: 'rgba(16, 185, 129, 0.2)'
    },
    kpiBigNumber: { fontSize: 34, fontWeight: 'bold', color: '#10B981' },
    kpiBigLabel: { fontSize: 12, color: '#94A3B8', marginTop: 4, letterSpacing: 0.5 },

    kpiDualRow: { flexDirection: 'row', gap: 10 },
    kpiDualCard: {
        flex: 1,
        backgroundColor: '#121826',
        borderRadius: 14,
        padding: 14,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.06)'
    },
    kpiDualNumber: { fontSize: 20, fontWeight: 'bold', color: '#F8FAFC' },
    kpiDualLabel: { fontSize: 11, color: '#64748B', marginTop: 2 },

    // Rango Grid Historial
    rangoGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginBottom: 16
    },
    rangoCard: {
        width: (width - 40) / 2,
        backgroundColor: '#121826',
        borderRadius: 12,
        padding: 12,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.06)'
    },
    rangoValue: { fontSize: 18, fontWeight: 'bold', color: '#F8FAFC' },
    rangoLabel: { fontSize: 10, color: '#64748B', marginTop: 2, fontWeight: '600' },

    historyListHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10
    },
    historyListTitle: { fontSize: 14, fontWeight: 'bold', color: '#CBD5E1' },
    historyListSubtitle: { fontSize: 11, color: '#64748B' },

    // Tarjetas del Historial
    historyCard: {
        backgroundColor: '#121826',
        borderRadius: 14,
        padding: 14,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.06)'
    },
    historyTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    historyIdBox: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    shiftBadge: {
        backgroundColor: '#1E293B',
        paddingHorizontal: 8,
        paddingVertical: 5,
        borderRadius: 6
    },
    shiftBadgeText: { fontSize: 13, fontWeight: 'bold', color: '#38BDF8' },
    historyCajero: { fontSize: 14, fontWeight: '600', color: '#F8FAFC' },
    historyCuentas: { fontSize: 11, color: '#64748B' },
    historyVentas: { fontSize: 16, fontWeight: 'bold', color: '#10B981' },
    historyPropinas: { fontSize: 10, color: '#FDB813', marginTop: 2 },
    cardDivider: { height: 1, backgroundColor: 'rgba(255,255,255,0.04)', marginVertical: 10 },

    historyDatesRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    dateCol: { flex: 1 },
    dateLabel: { fontSize: 9, fontWeight: 'bold', color: '#64748B', letterSpacing: 0.5 },
    dateVal: { fontSize: 11, color: '#94A3B8', marginTop: 2 },

    emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 50 },
    emptyText: { color: '#64748B', fontSize: 13, marginTop: 10 }
});

export default TurnosScreen;