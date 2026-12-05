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
    Animated,
    Dimensions
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { getDashboardMeserosTurno } from '../services/api';

const { width } = Dimensions.get('window');

const formatMoney = (val) => {
    return '$' + Number(val || 0).toLocaleString('es-MX', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    });
};

const KpiCard = ({ icon, label, value, color = '#10B981' }) => (
    <View style={styles.kpiCard}>
        <View style={[styles.kpiIconBox, { backgroundColor: `${color}15` }]}>
            <MaterialCommunityIcons name={icon} size={20} color={color} />
        </View>
        <Text style={styles.kpiValue}>{value}</Text>
        <Text style={styles.kpiLabel}>{label}</Text>
    </View>
);

const MeserosScreen = ({ navigation }) => {
    const { user } = useAuth();
    const restaurantId = user?.restaurants?.[0]?.id;

    const [data, setData] = useState({
        resumen: {
            ventas_totales: 0,
            propinas_totales: 0,
            cuentas_totales: 0,
            personas_atendidas: 0,
            ticket_promedio: 0
        },
        meseros: []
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

    const loadMeseros = useCallback(async (silent = false) => {
        if (!restaurantId) {
            setIsLoading(false);
            return;
        }

        try {
            const res = await getDashboardMeserosTurno(restaurantId);
            if (res.data?.success && res.data?.data) {
                setData(res.data.data);
            }
        } catch (error) {
            console.error('[Meseros] Error cargando datos:', error.message);
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    }, [restaurantId]);

    useFocusEffect(
        useCallback(() => {
            loadMeseros();
            let interval;
            if (isLive && restaurantId) {
                interval = setInterval(() => loadMeseros(true), 10000);
            }
            return () => {
                if (interval) clearInterval(interval);
            };
        }, [isLive, restaurantId, loadMeseros])
    );

    const onRefresh = () => {
        setIsRefreshing(true);
        loadMeseros();
    };

    const res = data.resumen || {};
    const meserosList = data.meseros || [];

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <StatusBar barStyle="light-content" backgroundColor="#0B0F19" />

            {/* HEADER */}
            <View style={styles.header}>
                <View style={styles.headerLeft}>
                    <Text style={styles.headerTitle}>Meseros</Text>
                    <Text style={styles.headerSubtitle}>Desempeño individual — turno actual</Text>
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

            {isLoading && !isRefreshing ? (
                <View style={styles.centerContainer}>
                    <ActivityIndicator size="large" color="#10B981" />
                    <Text style={styles.loadingText}>Calculando ventas del equipo...</Text>
                </View>
            ) : (
                <FlatList
                    data={meserosList}
                    keyExtractor={(item) => String(item.id)}
                    contentContainerStyle={styles.listPadding}
                    refreshControl={
                        <RefreshControl
                            refreshing={isRefreshing}
                            onRefresh={onRefresh}
                            tintColor="#10B981"
                            colors={['#10B981']}
                        />
                    }
                    ListHeaderComponent={
                        <>
                            {/* 4 KPIS MAESTROS */}
                            <View style={styles.kpiGrid}>
                                <KpiCard
                                    icon="cash-multiple"
                                    label="VENTAS TOTALES"
                                    value={formatMoney(res.ventas_totales)}
                                    color="#10B981"
                                />
                                <KpiCard
                                    icon="hand-coin"
                                    label="PROPINAS"
                                    value={formatMoney(res.propinas_totales)}
                                    color="#FDB813"
                                />
                                <KpiCard
                                    icon="receipt"
                                    label="CUENTAS"
                                    value={res.cuentas_totales || 0}
                                    color="#38BDF8"
                                />
                                <KpiCard
                                    icon="account-group"
                                    label="PERSONAS ATENDIDAS"
                                    value={res.personas_atendidas || 0}
                                    color="#A855F7"
                                />
                            </View>

                            <View style={styles.rankingHeader}>
                                <Text style={styles.rankingTitle}>Personal en Turno</Text>
                                <Text style={styles.rankingSub}>{meserosList.length} miembros activos</Text>
                            </View>
                        </>
                    }
                    ListEmptyComponent={
                        <View style={styles.emptyContainer}>
                            <MaterialCommunityIcons name="account-off-outline" size={54} color="#334155" />
                            <Text style={styles.emptyTitle}>Sin actividad de meseros en el período.</Text>
                            <Text style={styles.emptySub}>
                                Las órdenes cobradas y comandas abiertas se reflejarán automáticamente aquí.
                            </Text>
                        </View>
                    }
                    renderItem={({ item, index }) => (
                        <View style={styles.card}>
                            <View style={styles.cardTopRow}>
                                <View style={styles.avatarRow}>
                                    <View
                                        style={[
                                            styles.avatarBox,
                                            { backgroundColor: item.es_caja ? '#38BDF820' : '#10B98120' }
                                        ]}
                                    >
                                        <MaterialCommunityIcons
                                            name={item.es_caja ? 'point-of-sale' : 'account'}
                                            size={20}
                                            color={item.es_caja ? '#38BDF8' : '#10B981'}
                                        />
                                    </View>
                                    <View>
                                        <Text style={styles.meseroName} numberOfLines={1}>{item.nombre}</Text>
                                        <Text style={styles.meseroRole}>
                                            {item.es_caja ? 'Punto de Venta / Rápido' : `Mesero #${item.id}`}
                                        </Text>
                                    </View>
                                </View>

                                <View style={{ alignItems: 'flex-end' }}>
                                    <Text style={styles.meseroVentas}>{formatMoney(item.ventas)}</Text>
                                    <Text style={styles.meseroPorcentaje}>{item.porcentaje_ventas}% del turno</Text>
                                </View>
                            </View>

                            {/* BARRA DE PARTICIPACIÓN EN VENTAS */}
                            <View style={styles.progressContainer}>
                                <View style={styles.progressBackground}>
                                    <View
                                        style={[
                                            styles.progressFill,
                                            {
                                                width: `${Math.min(item.porcentaje_ventas, 100)}%`,
                                                backgroundColor: item.es_caja ? '#38BDF8' : index === 0 ? '#FDB813' : '#10B981'
                                            }
                                        ]}
                                    />
                                </View>
                            </View>

                            {/* MÉTRICAS SECUNDARIAS */}
                            <View style={styles.metricsRow}>
                                <View style={styles.metricItem}>
                                    <Text style={styles.metricVal}>{item.cuentas}</Text>
                                    <Text style={styles.metricLbl}>Cuentas</Text>
                                </View>
                                <View style={styles.metricDivider} />
                                <View style={styles.metricItem}>
                                    <Text style={styles.metricVal}>{item.personas}</Text>
                                    <Text style={styles.metricLbl}>Personas</Text>
                                </View>
                                <View style={styles.metricDivider} />
                                <View style={styles.metricItem}>
                                    <Text style={styles.metricVal}>{formatMoney(item.ticket_promedio)}</Text>
                                    <Text style={styles.metricLbl}>Ticket prom.</Text>
                                </View>
                                <View style={styles.metricDivider} />
                                <View style={styles.metricItem}>
                                    <Text style={[styles.metricVal, { color: '#FDB813' }]}>{formatMoney(item.propinas)}</Text>
                                    <Text style={styles.metricLbl}>Propina</Text>
                                </View>
                            </View>
                        </View>
                    )}
                />
            )}
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0B0F19' },
    centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    loadingText: { color: '#94A3B8', marginTop: 12, fontSize: 13 },
    listPadding: { paddingHorizontal: 16, paddingBottom: 30 },

    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingTop: 8,
        paddingBottom: 14
    },
    headerLeft: { flex: 1 },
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

    // KPI Grid
    kpiGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        marginVertical: 10,
        gap: 10
    },
    kpiCard: {
        width: (width - 42) / 2,
        backgroundColor: '#121826',
        borderRadius: 16,
        padding: 14,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.06)'
    },
    kpiIconBox: { width: 34, height: 34, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
    kpiValue: { fontSize: 20, fontWeight: 'bold', color: '#F8FAFC' },
    kpiLabel: { fontSize: 10, fontWeight: 'bold', color: '#64748B', marginTop: 4, letterSpacing: 0.5 },

    rankingHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 14,
        marginBottom: 10
    },
    rankingTitle: { fontSize: 15, fontWeight: 'bold', color: '#CBD5E1' },
    rankingSub: { fontSize: 11, color: '#64748B' },

    // Tarjeta Mesero
    card: {
        backgroundColor: '#121826',
        borderRadius: 16,
        padding: 16,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.06)'
    },
    cardTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    avatarRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
    avatarBox: { width: 38, height: 38, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
    meseroName: { fontSize: 15, fontWeight: 'bold', color: '#F8FAFC' },
    meseroRole: { fontSize: 11, color: '#64748B', marginTop: 2 },
    meseroVentas: { fontSize: 16, fontWeight: 'bold', color: '#10B981' },
    meseroPorcentaje: { fontSize: 10, color: '#94A3B8', marginTop: 2 },

    progressContainer: { marginVertical: 12 },
    progressBackground: { height: 5, backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 3, overflow: 'hidden' },
    progressFill: { height: '100%', borderRadius: 3 },

    metricsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingTop: 4
    },
    metricItem: { flex: 1, alignItems: 'center' },
    metricVal: { fontSize: 13, fontWeight: 'bold', color: '#F8FAFC' },
    metricLbl: { fontSize: 9, color: '#64748B', marginTop: 2 },
    metricDivider: { width: 1, height: 20, backgroundColor: 'rgba(255,255,255,0.06)' },

    emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 60, paddingHorizontal: 30 },
    emptyTitle: { fontSize: 15, fontWeight: 'bold', color: '#94A3B8', textAlign: 'center', marginTop: 14 },
    emptySub: { fontSize: 12, color: '#64748B', textAlign: 'center', marginTop: 6, lineHeight: 18 }
});

export default MeserosScreen;