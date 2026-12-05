import React, { useState, useEffect, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    FlatList,
    StatusBar,
    TouchableOpacity,
    ActivityIndicator,
    RefreshControl,
    Modal,
    ScrollView,
    TextInput,
    Dimensions
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { getDashboardCortes, getDashboardCorteDetalle } from '../services/api';

const { width, height } = Dimensions.get('window');

const formatMoney = (val) => {
    return '$' + Number(val || 0).toLocaleString('es-MX', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    });
};

const formatDateTime = (dateStr) => {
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
    } catch {
        return dateStr;
    }
};

const CortesScreen = ({ navigation }) => {
    const { user } = useAuth();
    const restaurantId = user?.restaurants?.[0]?.id;

    const [cortes, setCortes] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);

    // Filtros
    const [activeFilter, setActiveFilter] = useState('ultimos5'); // 'ultimos5' | 'rango'
    const [fechaInicio, setFechaInicio] = useState('2026-09-01');
    const [fechaFin, setFechaFin] = useState('2026-09-03');
    const [modalRangoVisible, setModalRangoVisible] = useState(false);

    // Modal de Detalle de Corte
    const [selectedTurnoId, setSelectedTurnoId] = useState(null);
    const [detalle, setDetalle] = useState(null);
    const [loadingDetalle, setLoadingDetalle] = useState(false);
    const [modalDetalleVisible, setModalDetalleVisible] = useState(false);

    const loadCortes = useCallback(async (silent = false) => {
        if (!restaurantId) {
            setIsLoading(false);
            return;
        }

        try {
            if (!silent) setIsLoading(true);
            const params = {};
            if (activeFilter === 'ultimos5') {
                params.limite = 5;
            } else if (activeFilter === 'rango') {
                params.fechaInicio = fechaInicio;
                params.fechaFin = fechaFin;
            }

            const res = await getDashboardCortes(restaurantId, params);
            if (res.data?.success && res.data?.data) {
                setCortes(res.data.data);
            }
        } catch (error) {
            console.error('[Cortes] Error cargando lista:', error.message);
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    }, [restaurantId, activeFilter, fechaInicio, fechaFin]);

    useFocusEffect(
        useCallback(() => {
            loadCortes();
        }, [loadCortes])
    );

    const onRefresh = () => {
        setIsRefreshing(true);
        loadCortes(true);
    };

    const handleOpenDetalle = async (idturno) => {
        setSelectedTurnoId(idturno);
        setModalDetalleVisible(true);
        setLoadingDetalle(true);

        try {
            const res = await getDashboardCorteDetalle(restaurantId, idturno);
            if (res.data?.success && res.data?.data) {
                setDetalle(res.data.data);
            }
        } catch (error) {
            console.error('[Cortes] Error al cargar detalle:', error.message);
        } finally {
            setLoadingDetalle(false);
        }
    };

    const handleApplyRango = () => {
        setModalRangoVisible(false);
        setActiveFilter('rango');
    };

    const turnoInfo = detalle?.turno || {};
    const metricas = detalle?.metricas || {};
    const flujo = detalle?.flujo_caja || {};
    const declaradoList = detalle?.declarado || [];
    const movsList = detalle?.movimientos || [];

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <StatusBar barStyle="light-content" backgroundColor="#0B0F19" />

            {/* HEADER */}
            <View style={styles.header}>
                <View>
                    <Text style={styles.headerTitle}>Cortes</Text>
                    <Text style={styles.headerSubtitle}>Cierres de caja por turno</Text>
                </View>

                <TouchableOpacity onPress={onRefresh} style={styles.refreshBtn}>
                    <Feather name="rotate-cw" size={15} color="#10B981" />
                    <Text style={styles.refreshBtnText}>Actualizar</Text>
                </TouchableOpacity>
            </View>

            {/* SELECTOR DE FILTRO */}
            <View style={styles.filterRow}>
                <TouchableOpacity
                    style={[styles.filterChip, activeFilter === 'ultimos5' && styles.filterChipActive]}
                    onPress={() => setActiveFilter('ultimos5')}
                >
                    <Text style={[styles.filterChipText, activeFilter === 'ultimos5' && styles.filterChipTextActive]}>
                        Últimos 5
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={[styles.filterChip, activeFilter === 'rango' && styles.filterChipActive]}
                    onPress={() => setModalRangoVisible(true)}
                >
                    <Text style={[styles.filterChipText, activeFilter === 'rango' && styles.filterChipTextActive]}>
                        {activeFilter === 'rango' ? `${fechaInicio} → ${fechaFin}` : 'DESDE - HASTA'}
                    </Text>
                </TouchableOpacity>
            </View>

            {isLoading && !isRefreshing ? (
                <View style={styles.centerContainer}>
                    <ActivityIndicator size="large" color="#10B981" />
                    <Text style={styles.loadingText}>Cargando cortes de caja...</Text>
                </View>
            ) : (
                <FlatList
                    data={cortes}
                    keyExtractor={(item) => String(item.idturno)}
                    contentContainerStyle={styles.listContent}
                    refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor="#10B981" />}
                    ListEmptyComponent={
                        <View style={styles.emptyContainer}>
                            <MaterialCommunityIcons name="cash-register" size={54} color="#334155" />
                            <Text style={styles.emptyTitle}>No hay cortes de caja en este periodo.</Text>
                        </View>
                    }
                    renderItem={({ item }) => (
                        <TouchableOpacity
                            style={styles.corteCard}
                            activeOpacity={0.7}
                            onPress={() => handleOpenDetalle(item.idturno)}
                        >
                            <View style={styles.corteCardTop}>
                                <View>
                                    <Text style={styles.corteCardTitle}>Turno #{item.idturno}</Text>
                                    <Text style={styles.corteCardDate}>{formatDateTime(item.cierre)}</Text>
                                    <Text style={styles.corteCardCajero}>{item.cajero}</Text>
                                </View>

                                <View style={{ alignItems: 'flex-end' }}>
                                    <Text style={styles.corteCuentas}>{item.cuentas} cuentas</Text>
                                    <Text style={styles.corteVentaBruta}>{formatMoney(item.ventas_brutas)}</Text>
                                    <Text style={styles.corteMeta}>Brutas {formatMoney(item.ventas_brutas)}</Text>
                                    <Text style={styles.corteMeta}>Declarado {formatMoney(item.declarado)}</Text>
                                </View>
                            </View>

                            <View style={styles.corteDivider} />

                            <View style={styles.corteCardBottom}>
                                <Text style={styles.corteVerDetalle}>Ver auditoría de cierre</Text>
                                <Feather name="chevron-right" size={16} color="#10B981" />
                            </View>
                        </TouchableOpacity>
                    )}
                />
            )}

            {/* MODAL FILTRO DE RANGO */}
            <Modal
                visible={modalRangoVisible}
                transparent={true}
                animationType="fade"
                onRequestClose={() => setModalRangoVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalBox}>
                        <Text style={styles.modalCustomTitle}>Filtrar Cortes</Text>
                        <Text style={styles.modalCustomSub}>Formato: AAAA-MM-DD</Text>

                        <Text style={styles.inputLabel}>FECHA INICIO</Text>
                        <TextInput
                            style={styles.input}
                            value={fechaInicio}
                            onChangeText={setFechaInicio}
                            placeholder="2026-09-01"
                            placeholderTextColor="#64748B"
                        />

                        <Text style={styles.inputLabel}>FECHA FIN</Text>
                        <TextInput
                            style={styles.input}
                            value={fechaFin}
                            onChangeText={setFechaFin}
                            placeholder="2026-09-03"
                            placeholderTextColor="#64748B"
                        />

                        <View style={styles.modalBtnsRow}>
                            <TouchableOpacity
                                style={[styles.modalBtn, { backgroundColor: '#1E293B' }]}
                                onPress={() => setModalRangoVisible(false)}
                            >
                                <Text style={styles.modalBtnCancelText}>Cancelar</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={[styles.modalBtn, { backgroundColor: '#10B981' }]}
                                onPress={handleApplyRango}
                            >
                                <Text style={styles.modalBtnConfirmText}>Aplicar</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* MODAL DETALLE DE CORTE */}
            <Modal
                visible={modalDetalleVisible}
                animationType="slide"
                transparent={true}
                onRequestClose={() => setModalDetalleVisible(false)}
            >
                <View style={styles.modalOverlayBottom}>
                    <View style={styles.modalBottomContainer}>
                        {/* HEADER MODAL */}
                        <View style={styles.modalBottomHeader}>
                            <View>
                                <Text style={styles.modalBottomTitle}>Turno #{selectedTurnoId}</Text>
                                <Text style={styles.modalBottomSub}>Resumen de cierre de caja</Text>
                            </View>

                            <TouchableOpacity onPress={() => setModalDetalleVisible(false)} style={styles.closeBtn}>
                                <Feather name="x" size={20} color="#94A3B8" />
                            </TouchableOpacity>
                        </View>

                        {loadingDetalle || !detalle ? (
                            <View style={styles.centerContainer}>
                                <ActivityIndicator size="large" color="#10B981" />
                                <Text style={styles.loadingText}>Obteniendo auditoría de caja...</Text>
                            </View>
                        ) : (
                            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 30 }}>
                                {/* METADATA (APERTURA, CIERRE, CAJERO, FONDO) */}
                                <View style={styles.metaGrid}>
                                    <View style={styles.metaCol}>
                                        <Text style={styles.metaLabel}>APERTURA</Text>
                                        <Text style={styles.metaVal}>{formatDateTime(turnoInfo.apertura)}</Text>
                                    </View>
                                    <View style={styles.metaCol}>
                                        <Text style={styles.metaLabel}>CIERRE</Text>
                                        <Text style={styles.metaVal}>{formatDateTime(turnoInfo.cierre)}</Text>
                                    </View>
                                    <View style={styles.metaCol}>
                                        <Text style={styles.metaLabel}>CAJERO</Text>
                                        <Text style={styles.metaVal}>{turnoInfo.cajero}</Text>
                                    </View>
                                    <View style={styles.metaCol}>
                                        <Text style={styles.metaLabel}>FONDO INICIAL</Text>
                                        <Text style={[styles.metaVal, { color: '#38BDF8' }]}>
                                            {formatMoney(turnoInfo.fondo_inicial)}
                                        </Text>
                                    </View>
                                </View>

                                {/* 6 KPIS DE AUDITORÍA */}
                                <View style={styles.kpiGrid}>
                                    <View style={styles.kpiCard}>
                                        <Text style={styles.kpiCardVal}>{formatMoney(metricas.ventas_brutas)}</Text>
                                        <Text style={styles.kpiCardLabel}>VENTAS BRUTAS</Text>
                                    </View>
                                    <View style={styles.kpiCard}>
                                        <Text style={[styles.kpiCardVal, { color: '#10B981' }]}>
                                            {formatMoney(metricas.ventas_netas)}
                                        </Text>
                                        <Text style={styles.kpiCardLabel}>VENTAS NETAS</Text>
                                    </View>
                                    <View style={styles.kpiCard}>
                                        <Text style={[styles.kpiCardVal, { color: metricas.descuentos > 0 ? '#EF4444' : '#F8FAFC' }]}>
                                            {formatMoney(metricas.descuentos)}
                                        </Text>
                                        <Text style={styles.kpiCardLabel}>DESCUENTOS</Text>
                                    </View>
                                    <View style={styles.kpiCard}>
                                        <Text style={[styles.kpiCardVal, { color: metricas.cancelaciones > 0 ? '#EF4444' : '#F8FAFC' }]}>
                                            {formatMoney(metricas.cancelaciones)}
                                        </Text>
                                        <Text style={styles.kpiCardLabel}>CANCELACIONES</Text>
                                    </View>
                                    <View style={styles.kpiCard}>
                                        <Text style={[styles.kpiCardVal, { color: '#FDB813' }]}>
                                            {formatMoney(metricas.propinas)}
                                        </Text>
                                        <Text style={styles.kpiCardLabel}>PROPINAS</Text>
                                    </View>
                                    <View style={styles.kpiCard}>
                                        <Text style={styles.kpiCardVal}>{metricas.tickets}</Text>
                                        <Text style={styles.kpiCardLabel}>TICKETS</Text>
                                    </View>
                                </View>

                                {/* SECCIÓN CAJA (ENTRA Y SALE) */}
                                <View style={styles.detailCard}>
                                    <Text style={styles.detailCardTitle}>CAJA</Text>

                                    {/* ENTRA */}
                                    <Text style={styles.subSectionTitle}>ENTRA A CAJA</Text>
                                    <View style={styles.flowRow}>
                                        <Text style={styles.flowLabel}>Fondo inicial</Text>
                                        <Text style={styles.flowPlus}>+ {formatMoney(flujo.entra?.fondo_inicial)}</Text>
                                    </View>
                                    <View style={styles.flowRow}>
                                        <Text style={styles.flowLabel}>Ventas en efectivo</Text>
                                        <Text style={styles.flowPlus}>+ {formatMoney(flujo.entra?.efectivo)}</Text>
                                    </View>
                                    <View style={styles.flowRow}>
                                        <Text style={styles.flowLabel}>Ventas con tarjeta</Text>
                                        <Text style={styles.flowPlus}>+ {formatMoney(flujo.entra?.tarjeta)}</Text>
                                    </View>

                                    {/* SALE */}
                                    <Text style={[styles.subSectionTitle, { marginTop: 12 }]}>SALE DE CAJA</Text>
                                    <View style={styles.flowRow}>
                                        <Text style={styles.flowLabel}>Retiros en efectivo</Text>
                                        <Text style={styles.flowMinus}>− {formatMoney(flujo.sale?.retiros)}</Text>
                                    </View>
                                    <View style={styles.flowRow}>
                                        <Text style={styles.flowLabel}>Propinas pagadas</Text>
                                        <Text style={styles.flowMinus}>− {formatMoney(flujo.sale?.propinas_pagadas)}</Text>
                                    </View>

                                    {/* TOTALES DE CIERRE */}
                                    <View style={styles.corteDivider} />
                                    <View style={styles.flowRow}>
                                        <View>
                                            <Text style={styles.totalBoldLabel}>Saldo final</Text>
                                            <Text style={styles.totalSubLabel}>Efectivo + tarjeta + otros</Text>
                                        </View>
                                        <Text style={[styles.totalBoldVal, { color: '#38BDF8' }]}>
                                            {formatMoney(flujo.saldo_final)}
                                        </Text>
                                    </View>
                                    <View style={[styles.flowRow, { marginTop: 6 }]}>
                                        <View>
                                            <Text style={styles.totalBoldLabel}>Efectivo final</Text>
                                            <Text style={styles.totalSubLabel}>Solo efectivo en el cajón</Text>
                                        </View>
                                        <Text style={[styles.totalBoldVal, { color: '#10B981' }]}>
                                            {formatMoney(flujo.efectivo_final)}
                                        </Text>
                                    </View>
                                </View>

                                {/* DECLARADO POR CAJERO */}
                                <View style={styles.detailCard}>
                                    <Text style={styles.detailCardTitle}>DECLARADO POR CAJERO</Text>
                                    {declaradoList.length > 0 ? (
                                        declaradoList.map((dec, idx) => (
                                            <View key={idx} style={styles.flowRow}>
                                                <Text style={styles.flowLabel}>{dec.forma}</Text>
                                                <Text style={styles.flowVal}>{formatMoney(dec.importe)}</Text>
                                            </View>
                                        ))
                                    ) : (
                                        <Text style={styles.emptyTextMuted}>Sin declarado registrado.</Text>
                                    )}
                                </View>

                                {/* MOVIMIENTOS DE CAJA */}
                                <View style={styles.detailCard}>
                                    <Text style={styles.detailCardTitle}>MOVIMIENTOS DE CAJA</Text>
                                    {movsList.length > 0 ? (
                                        movsList.map((m, idx) => (
                                            <View key={idx} style={styles.flowRow}>
                                                <View>
                                                    <Text style={styles.flowLabel}>{m.concepto}</Text>
                                                    <Text style={styles.totalSubLabel}>{m.referencia}</Text>
                                                </View>
                                                <Text style={styles.flowVal}>{formatMoney(m.importe)}</Text>
                                            </View>
                                        ))
                                    ) : (
                                        <Text style={styles.emptyTextMuted}>Sin movimientos de caja registrados.</Text>
                                    )}
                                </View>
                            </ScrollView>
                        )}
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0B0F19' },
    centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 40 },
    loadingText: { color: '#94A3B8', marginTop: 12, fontSize: 13 },
    listContent: { paddingHorizontal: 16, paddingBottom: 20 },

    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingTop: 8,
        paddingBottom: 10
    },
    headerTitle: { fontSize: 22, fontWeight: 'bold', color: '#F8FAFC' },
    headerSubtitle: { fontSize: 12, color: '#94A3B8', marginTop: 2 },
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

    // Filtros
    filterRow: {
        flexDirection: 'row',
        paddingHorizontal: 16,
        gap: 8,
        marginBottom: 12
    },
    filterChip: {
        paddingHorizontal: 14,
        paddingVertical: 7,
        borderRadius: 10,
        backgroundColor: '#121826',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.06)'
    },
    filterChipActive: { backgroundColor: '#10B981', borderColor: '#10B981' },
    filterChipText: { fontSize: 12, color: '#94A3B8', fontWeight: 'bold' },
    filterChipTextActive: { color: '#FFFFFF' },

    // Tarjeta de Corte
    corteCard: {
        backgroundColor: '#121826',
        borderRadius: 16,
        padding: 16,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.06)'
    },
    corteCardTop: { flexDirection: 'row', justifyContent: 'space-between' },
    corteCardTitle: { fontSize: 17, fontWeight: 'bold', color: '#38BDF8' },
    corteCardDate: { fontSize: 12, color: '#CBD5E1', marginTop: 3 },
    corteCardCajero: { fontSize: 12, color: '#64748B', marginTop: 2 },

    corteCuentas: { fontSize: 12, color: '#94A3B8' },
    corteVentaBruta: { fontSize: 18, fontWeight: 'bold', color: '#10B981', marginTop: 2 },
    corteMeta: { fontSize: 11, color: '#64748B', marginTop: 2 },

    corteDivider: { height: 1, backgroundColor: 'rgba(255,255,255,0.04)', marginVertical: 10 },
    corteCardBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    corteVerDetalle: { fontSize: 12, color: '#10B981', fontWeight: '600' },

    emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 60 },
    emptyTitle: { color: '#64748B', fontSize: 14, marginTop: 10 },
    emptyTextMuted: { color: '#64748B', fontSize: 12, fontStyle: 'italic', marginVertical: 4 },

    // Modal Bottom (Auditoría de Corte)
    modalOverlayBottom: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'flex-end' },
    modalBottomContainer: {
        backgroundColor: '#0F172A',
        borderTopLeftRadius: 22,
        borderTopRightRadius: 22,
        paddingHorizontal: 20,
        paddingTop: 16,
        maxHeight: height * 0.9
    },
    modalBottomHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingBottom: 12,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.06)'
    },
    modalBottomTitle: { fontSize: 18, fontWeight: 'bold', color: '#F8FAFC' },
    modalBottomSub: { fontSize: 11, color: '#64748B', marginTop: 2 },
    closeBtn: { padding: 6, backgroundColor: '#1E293B', borderRadius: 16 },

    // Metadata Grid
    metaGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        backgroundColor: '#121826',
        borderRadius: 12,
        padding: 10,
        marginVertical: 12
    },
    metaCol: { width: '50%', padding: 6 },
    metaLabel: { fontSize: 9, fontWeight: 'bold', color: '#64748B', letterSpacing: 0.5 },
    metaVal: { fontSize: 12, fontWeight: '600', color: '#F8FAFC', marginTop: 2 },

    // KPIs Grid
    kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
    kpiCard: {
        width: (width - 56) / 2,
        backgroundColor: '#121826',
        borderRadius: 12,
        padding: 12,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.04)'
    },
    kpiCardVal: { fontSize: 16, fontWeight: 'bold', color: '#F8FAFC' },
    kpiCardLabel: { fontSize: 9, fontWeight: 'bold', color: '#64748B', marginTop: 3, letterSpacing: 0.5 },

    // Cards de Detalle
    detailCard: {
        backgroundColor: '#121826',
        borderRadius: 14,
        padding: 14,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.04)'
    },
    detailCardTitle: { fontSize: 11, fontWeight: '800', color: '#CBD5E1', letterSpacing: 0.5, marginBottom: 8 },
    subSectionTitle: { fontSize: 10, fontWeight: 'bold', color: '#64748B', letterSpacing: 0.5, marginBottom: 4 },
    flowRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
    flowLabel: { fontSize: 12, color: '#94A3B8' },
    flowPlus: { fontSize: 12, fontWeight: 'bold', color: '#10B981' },
    flowMinus: { fontSize: 12, fontWeight: 'bold', color: '#EF4444' },
    flowVal: { fontSize: 12, fontWeight: '600', color: '#F8FAFC' },
    totalBoldLabel: { fontSize: 13, fontWeight: 'bold', color: '#F8FAFC' },
    totalSubLabel: { fontSize: 10, color: '#64748B' },
    totalBoldVal: { fontSize: 16, fontWeight: 'bold' },

    // Modal Rango
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', alignItems: 'center', padding: 20 },
    modalBox: { width: '100%', backgroundColor: '#121826', borderRadius: 16, padding: 20 },
    modalCustomTitle: { fontSize: 16, fontWeight: 'bold', color: '#F8FAFC' },
    modalCustomSub: { fontSize: 12, color: '#64748B', marginBottom: 14 },
    inputLabel: { fontSize: 10, fontWeight: 'bold', color: '#94A3B8', marginBottom: 4 },
    input: { backgroundColor: '#0B0F19', color: '#F8FAFC', padding: 10, borderRadius: 8, marginBottom: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
    modalBtnsRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
    modalBtn: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
    modalBtnCancelText: { color: '#94A3B8', fontWeight: 'bold', fontSize: 13 },
    modalBtnConfirmText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 13 }
});

export default CortesScreen;