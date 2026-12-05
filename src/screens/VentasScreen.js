import React, { useState, useEffect, useCallback, useMemo } from 'react';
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
    Modal,
    TextInput,
    Dimensions
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { getDashboardVentas, getDashboardCuentaDetalle } from '../services/api';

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

const FILTROS = [
    { id: 'turno', label: 'Turno actual' },
    { id: 'hoy', label: 'Hoy' },
    { id: '7dias', label: 'Últimos 7 días' },
    { id: '30dias', label: 'Últimos 30 días' },
    { id: 'mes', label: 'Este mes' },
    { id: 'custom', label: 'Personalizado' }
];

// ------------------------------------------------------------------
// --- PANTALLA PRINCIPAL ---
// ------------------------------------------------------------------
const VentasScreen = ({ navigation }) => {
    const { user } = useAuth();
    const restaurantId = user?.restaurants?.[0]?.id;

    const [activeMainTab, setActiveMainTab] = useState('resumen'); // 'resumen' | 'ordenes'
    const [selectedFiltro, setSelectedFiltro] = useState('turno');

    // Rango personalizado (YYYY-MM-DD)
    const [fechaInicio, setFechaInicio] = useState(new Date().toISOString().split('T')[0]);
    const [fechaFin, setFechaFin] = useState(new Date().toISOString().split('T')[0]);
    const [modalCustomVisible, setModalCustomVisible] = useState(false);

    // Modal de Detalle de Cuenta
    const [selectedFolio, setSelectedFolio] = useState(null);
    const [detalleCuenta, setDetalleCuenta] = useState(null);
    const [loadingDetalle, setLoadingDetalle] = useState(false);
    const [modalDetalleVisible, setModalDetalleVisible] = useState(false);

    const [ventasData, setVentasData] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);

    const loadVentas = useCallback(async (silent = false) => {
        if (!restaurantId) {
            setIsLoading(false);
            return;
        }

        try {
            if (!silent) setIsLoading(true);

            const params = { filtro: selectedFiltro };
            if (selectedFiltro === 'custom') {
                params.fechaInicio = fechaInicio;
                params.fechaFin = fechaFin;
            }

            const res = await getDashboardVentas(restaurantId, params);
            if (res.data?.success && res.data?.data) {
                setVentasData(res.data.data);
            }
        } catch (error) {
            console.error('[Ventas] Error cargando ventas:', error.message);
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    }, [restaurantId, selectedFiltro, fechaInicio, fechaFin]);

    useFocusEffect(
        useCallback(() => {
            loadVentas();
        }, [loadVentas])
    );

    const onRefresh = () => {
        setIsRefreshing(true);
        loadVentas(true);
    };

    const handleSelectFiltro = (filtroId) => {
        if (filtroId === 'custom') {
            setModalCustomVisible(true);
        } else {
            setSelectedFiltro(filtroId);
        }
    };

    const handleApplyCustomDates = () => {
        setModalCustomVisible(false);
        setSelectedFiltro('custom');
    };

    const handleOpenDetalle = async (folio) => {
        setSelectedFolio(folio);
        setModalDetalleVisible(true);
        setLoadingDetalle(true);

        try {
            const res = await getDashboardCuentaDetalle(restaurantId, folio);
            if (res.data?.success && res.data?.data) {
                setDetalleCuenta(res.data.data);
            }
        } catch (e) {
            console.error('[Ventas] Error detalle orden:', e.message);
        } finally {
            setLoadingDetalle(false);
        }
    };

    const res = ventasData?.resumen || {};
    const categorias = ventasData?.categorias || {};
    const pagos = ventasData?.formas_pago || [];
    const tiposServicio = ventasData?.tipos_servicio || [];
    const detalleDiario = ventasData?.detalle_diario || [];
    const ordenes = ventasData?.ordenes || [];

    // Cálculo de valor máximo para normalizar la gráfica de barras
    const maxVentaDiaria = useMemo(() => {
        if (!detalleDiario.length) return 1;
        return Math.max(...detalleDiario.map(d => d.ventas), 1);
    }, [detalleDiario]);

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <StatusBar barStyle="light-content" backgroundColor="#0B0F19" />

            {/* HEADER */}
            <View style={styles.header}>
                <View>
                    <Text style={styles.headerTitle}>Ventas</Text>
                    <Text style={styles.headerSubtitle}>Resumen y órdenes por turno o periodo</Text>
                </View>

                <TouchableOpacity onPress={onRefresh} style={styles.refreshBtn}>
                    <Feather name="rotate-cw" size={15} color="#10B981" />
                    <Text style={styles.refreshBtnText}>Actualizar</Text>
                </TouchableOpacity>
            </View>

            {/* SELECTOR PRINCIPAL: RESUMEN VS ÓRDENES */}
            <View style={styles.mainTabs}>
                <TouchableOpacity
                    style={[styles.mainTabBtn, activeMainTab === 'resumen' && styles.mainTabBtnActive]}
                    onPress={() => setActiveMainTab('resumen')}
                >
                    <Text style={[styles.mainTabText, activeMainTab === 'resumen' && styles.mainTabTextActive]}>
                        Resumen
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={[styles.mainTabBtn, activeMainTab === 'ordenes' && styles.mainTabBtnActive]}
                    onPress={() => setActiveMainTab('ordenes')}
                >
                    <Text style={[styles.mainTabText, activeMainTab === 'ordenes' && styles.mainTabTextActive]}>
                        Órdenes ({ordenes.length})
                    </Text>
                </TouchableOpacity>
            </View>

            {/* SELECTOR DE FILTROS DE TIEMPO */}
            <View style={styles.filterScrollContainer}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
                    {FILTROS.map((f) => (
                        <TouchableOpacity
                            key={f.id}
                            style={[
                                styles.chip,
                                selectedFiltro === f.id && styles.chipActive
                            ]}
                            onPress={() => handleSelectFiltro(f.id)}
                        >
                            <Text style={[styles.chipText, selectedFiltro === f.id && styles.chipTextActive]}>
                                {f.label}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </ScrollView>
            </View>

            {isLoading && !isRefreshing ? (
                <View style={styles.centerContainer}>
                    <ActivityIndicator size="large" color="#10B981" />
                    <Text style={styles.loadingText}>Procesando auditoría de ventas...</Text>
                </View>
            ) : activeMainTab === 'resumen' ? (
                /* ========================================================== */
                /* TAB RESUMEN                                                */
                /* ========================================================== */
                <ScrollView
                    style={styles.scrollArea}
                    contentContainerStyle={styles.scrollContent}
                    refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor="#10B981" />}
                >
                    {/* 4 KPIS SUPERIORES */}
                    <View style={styles.kpiGrid}>
                        <View style={styles.kpiCard}>
                            <Text style={styles.kpiValue}>{formatMoney(res.venta_total)}</Text>
                            <Text style={styles.kpiLabel}>Venta total</Text>
                        </View>
                        <View style={styles.kpiCard}>
                            <Text style={styles.kpiValue}>{res.tickets || 0}</Text>
                            <Text style={styles.kpiLabel}>Tickets</Text>
                        </View>
                        <View style={styles.kpiCard}>
                            <Text style={styles.kpiValue}>{formatMoney(res.ticket_promedio)}</Text>
                            <Text style={styles.kpiLabel}>Ticket promedio</Text>
                        </View>
                        <View style={styles.kpiCard}>
                            <Text style={[styles.kpiValue, { color: res.descuentos > 0 ? '#EF4444' : '#F8FAFC' }]}>
                                {formatMoney(res.descuentos)}
                            </Text>
                            <Text style={styles.kpiLabel}>Descuentos</Text>
                        </View>
                    </View>

                    {/* VISTA SEGÚN MODO: TURNO VS PERIODO */}
                    {ventasData?.modo === 'turno' ? (
                        <>
                            {/* CAJERO DEL TURNO */}
                            <View style={styles.cajeroBadge}>
                                <Feather name="user" size={14} color="#38BDF8" />
                                <Text style={styles.cajeroBadgeText}>Turno actual • Cajero: {ventasData.cajero}</Text>
                            </View>

                            {/* VENTA POR CATEGORÍA (SIN IVA) */}
                            <View style={styles.card}>
                                <Text style={styles.cardHeaderTitle}>VENTA POR CATEGORÍA (SIN IVA)</Text>
                                <View style={styles.rowBetween}>
                                    <Text style={styles.rowLabel}>Alimentos</Text>
                                    <Text style={styles.rowValue}>{formatMoney(categorias.alimentos)}</Text>
                                </View>
                                <View style={styles.rowBetween}>
                                    <Text style={styles.rowLabel}>Bebidas</Text>
                                    <Text style={styles.rowValue}>{formatMoney(categorias.bebidas)}</Text>
                                </View>
                                <View style={styles.rowBetween}>
                                    <Text style={styles.rowLabel}>Otros</Text>
                                    <Text style={styles.rowValue}>{formatMoney(categorias.otros)}</Text>
                                </View>
                                <View style={styles.rowBetween}>
                                    <Text style={styles.mutedLabel}>IVA incluido en el total</Text>
                                    <Text style={styles.mutedValue}>{formatMoney(categorias.iva)}</Text>
                                </View>
                                <View style={styles.divider} />
                                <View style={styles.rowBetween}>
                                    <Text style={styles.boldLabel}>Venta del turno</Text>
                                    <Text style={[styles.boldValue, { color: '#38BDF8' }]}>
                                        {formatMoney(categorias.venta_total)}
                                    </Text>
                                </View>
                            </View>

                            {/* FORMAS DE PAGO */}
                            <View style={styles.card}>
                                <Text style={styles.cardHeaderTitle}>FORMAS DE PAGO</Text>
                                {pagos.map((p, idx) => (
                                    <View key={idx} style={styles.rowBetween}>
                                        <Text style={styles.rowLabel}>{p.forma}</Text>
                                        <Text style={styles.boldValue}>{formatMoney(p.total)}</Text>
                                    </View>
                                ))}
                            </View>

                            {/* POR TIPO DE SERVICIO */}
                            <View style={styles.card}>
                                <Text style={styles.cardHeaderTitle}>POR TIPO DE SERVICIO</Text>
                                {tiposServicio.map((s, idx) => (
                                    <View key={idx} style={{ marginBottom: 8 }}>
                                        <View style={styles.rowBetween}>
                                            <Text style={styles.boldLabel}>{s.servicio}</Text>
                                            <Text style={styles.boldValue}>{formatMoney(s.ventas)}</Text>
                                        </View>
                                        <View style={styles.barTrack}>
                                            <View style={[styles.barFill, { width: `${s.porcentaje}%` }]} />
                                        </View>
                                        <Text style={styles.subText}>{s.tickets} tickets • {s.porcentaje}%</Text>
                                    </View>
                                ))}
                            </View>
                        </>
                    ) : (
                        <>
                            {/* GRÁFICA DE BARRAS DE VENTAS POR DÍA */}
                            <View style={styles.card}>
                                <Text style={styles.cardHeaderTitle}>VENTAS POR DÍA</Text>
                                <Text style={styles.subHeaderDates}>
                                    {selectedFiltro === 'custom' ? `${fechaInicio} → ${fechaFin}` : 'Comportamiento en el periodo'}
                                </Text>

                                <View style={styles.chartContainer}>
                                    {detalleDiario.map((dia, idx) => {
                                        const heightPercent = Math.max((dia.ventas / maxVentaDiaria) * 100, 8);
                                        const labelDia = dia.fecha.substring(5); // MM-DD
                                        return (
                                            <View key={idx} style={styles.chartBarCol}>
                                                <Text style={styles.barAmountText}>{formatMoney(dia.ventas)}</Text>
                                                <View style={styles.barTrackVertical}>
                                                    <View style={[styles.barFillVertical, { height: `${heightPercent}%` }]} />
                                                </View>
                                                <Text style={styles.barDateLabel}>{labelDia}</Text>
                                            </View>
                                        );
                                    })}
                                </View>
                            </View>

                            {/* DETALLE DIARIO EN TABLA */}
                            <View style={styles.card}>
                                <Text style={styles.cardHeaderTitle}>DETALLE DIARIO</Text>
                                <View style={styles.tableHeader}>
                                    <Text style={[styles.tableHeadCell, { flex: 1.2 }]}>DÍA</Text>
                                    <Text style={[styles.tableHeadCell, { flex: 1.3, textAlign: 'right' }]}>VENTAS</Text>
                                    <Text style={[styles.tableHeadCell, { flex: 1, textAlign: 'center' }]}>TKTS</Text>
                                    <Text style={[styles.tableHeadCell, { flex: 1.3, textAlign: 'right' }]}>PROM.</Text>
                                </View>

                                {detalleDiario.map((d, idx) => (
                                    <View key={idx} style={styles.tableRow}>
                                        <Text style={[styles.tableCell, { flex: 1.2 }]}>{d.fecha}</Text>
                                        <Text style={[styles.tableCell, { flex: 1.3, textAlign: 'right', color: '#10B981', fontWeight: 'bold' }]}>
                                            {formatMoney(d.ventas)}
                                        </Text>
                                        <Text style={[styles.tableCell, { flex: 1, textAlign: 'center' }]}>{d.tickets}</Text>
                                        <Text style={[styles.tableCell, { flex: 1.3, textAlign: 'right' }]}>{formatMoney(d.ticket_promedio)}</Text>
                                    </View>
                                ))}
                            </View>
                        </>
                    )}
                </ScrollView>
            ) : (
                /* ========================================================== */
                /* TAB ÓRDENES                                                */
                /* ========================================================== */
                <FlatList
                    data={ordenes}
                    keyExtractor={(item) => String(item.folio)}
                    contentContainerStyle={styles.scrollContent}
                    refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor="#10B981" />}
                    ListEmptyComponent={
                        <View style={styles.emptyContainer}>
                            <MaterialCommunityIcons name="receipt" size={50} color="#334155" />
                            <Text style={styles.emptyText}>No hay órdenes en este periodo.</Text>
                        </View>
                    }
                    renderItem={({ item }) => (
                        <View style={styles.orderCard}>
                            <View style={styles.orderCardLeft}>
                                <View style={styles.orderBadge}>
                                    <Text style={styles.orderBadgeText}>#{item.folio}</Text>
                                </View>
                                <View>
                                    <Text style={styles.orderTitle}>Folio #{item.folio}</Text>
                                    {item.descuento > 0 && (
                                        <Text style={styles.orderDescuento}>Desc. {formatMoney(item.descuento)}</Text>
                                    )}
                                </View>
                            </View>

                            <View style={styles.orderCardRight}>
                                <Text style={styles.orderTotal}>{formatMoney(item.total)}</Text>
                                <TouchableOpacity
                                    style={styles.verDetalleBtn}
                                    onPress={() => handleOpenDetalle(item.folio)}
                                >
                                    <Text style={styles.verDetalleText}>Ver detalle</Text>
                                    <Feather name="chevron-right" size={14} color="#10B981" />
                                </TouchableOpacity>
                            </View>
                        </View>
                    )}
                />
            )}

            {/* MODAL FILTRO PERSONALIZADO */}
            <Modal
                visible={modalCustomVisible}
                transparent={true}
                animationType="fade"
                onRequestClose={() => setModalCustomVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalBox}>
                        <Text style={styles.modalCustomTitle}>Filtro Personalizado</Text>
                        <Text style={styles.modalCustomSub}>Ingresa las fechas en formato AAAA-MM-DD</Text>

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
                                onPress={() => setModalCustomVisible(false)}
                            >
                                <Text style={styles.modalBtnCancelText}>Cancelar</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={[styles.modalBtn, { backgroundColor: '#10B981' }]}
                                onPress={handleApplyCustomDates}
                            >
                                <Text style={styles.modalBtnConfirmText}>Consultar</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* MODAL DETALLE DE CUENTA */}
            <Modal
                visible={modalDetalleVisible}
                animationType="slide"
                transparent={true}
                onRequestClose={() => setModalDetalleVisible(false)}
            >
                <View style={styles.modalOverlayBottom}>
                    <View style={styles.modalBottomContainer}>
                        <View style={styles.modalBottomHeader}>
                            <View>
                                <Text style={styles.modalBottomTitle}>Detalle de cuenta</Text>
                                <Text style={styles.modalBottomFolio}>#{selectedFolio}</Text>
                            </View>
                            <TouchableOpacity onPress={() => setModalDetalleVisible(false)} style={styles.closeBtn}>
                                <Feather name="x" size={20} color="#94A3B8" />
                            </TouchableOpacity>
                        </View>

                        {loadingDetalle || !detalleCuenta ? (
                            <View style={styles.centerContainer}>
                                <ActivityIndicator size="large" color="#10B981" />
                            </View>
                        ) : (
                            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 25 }}>
                                <View style={styles.heroTotalModal}>
                                    <Text style={styles.heroTotalModalLabel}>TOTAL</Text>
                                    <Text style={styles.heroTotalModalValue}>{formatMoney(detalleCuenta.cuenta?.total)}</Text>
                                </View>

                                <Text style={styles.sectionModalTitle}>
                                    PRODUCTOS ({detalleCuenta.productos?.length || 0})
                                </Text>
                                {(detalleCuenta.productos || []).map((p, idx) => (
                                    <View key={idx} style={styles.modalItemRow}>
                                        <Text style={styles.modalQtyText}>{p.cantidad}×</Text>
                                        <Text style={styles.modalItemName}>{p.producto}</Text>
                                        <Text style={styles.modalItemTotal}>{formatMoney(p.total)}</Text>
                                    </View>
                                ))}

                                <Text style={[styles.sectionModalTitle, { marginTop: 14 }]}>PAGOS</Text>
                                {(detalleCuenta.pagos || []).map((pg, idx) => (
                                    <View key={idx} style={styles.modalItemRow}>
                                        <Text style={styles.modalItemName}>{pg.metodo}</Text>
                                        <Text style={styles.modalItemTotal}>{formatMoney(pg.importe)}</Text>
                                    </View>
                                ))}
                            </ScrollView>
                        )}
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
};

// ------------------------------------------------------------------
// --- ESTILOS DE LA PANTALLA ---
// ------------------------------------------------------------------
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0B0F19' },
    centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 40 },
    loadingText: { color: '#94A3B8', marginTop: 12, fontSize: 13 },
    scrollArea: { flex: 1 },
    scrollContent: { paddingHorizontal: 16, paddingBottom: 30 },

    // Header
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingTop: 8,
        paddingBottom: 12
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

    // Selector Principal
    mainTabs: {
        flexDirection: 'row',
        backgroundColor: '#121826',
        borderRadius: 12,
        marginHorizontal: 16,
        padding: 4,
        marginBottom: 10
    },
    mainTabBtn: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 8 },
    mainTabBtnActive: { backgroundColor: '#1E293B' },
    mainTabText: { fontSize: 13, color: '#64748B', fontWeight: '600' },
    mainTabTextActive: { color: '#F8FAFC', fontWeight: 'bold' },

    // Filtros Horizontales
    filterScrollContainer: { marginBottom: 12 },
    filterScroll: { paddingHorizontal: 16, gap: 8 },
    chip: {
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 10,
        backgroundColor: '#121826',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.06)'
    },
    chipActive: { backgroundColor: '#10B981', borderColor: '#10B981' },
    chipText: { fontSize: 12, color: '#94A3B8', fontWeight: '600' },
    chipTextActive: { color: '#FFFFFF', fontWeight: 'bold' },

    // Grid KPIs
    kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
    kpiCard: {
        width: (width - 40) / 2,
        backgroundColor: '#121826',
        borderRadius: 14,
        padding: 14,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.06)'
    },
    kpiValue: { fontSize: 22, fontWeight: 'bold', color: '#F8FAFC' },
    kpiLabel: { fontSize: 11, color: '#64748B', marginTop: 4 },

    // Tarjetas Generales
    card: {
        backgroundColor: '#121826',
        borderRadius: 16,
        padding: 16,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.06)'
    },
    cardHeaderTitle: { fontSize: 11, fontWeight: '800', color: '#CBD5E1', letterSpacing: 0.5, marginBottom: 10 },
    subHeaderDates: { fontSize: 11, color: '#64748B', marginTop: -6, marginBottom: 12 },

    cajeroBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: 'rgba(56, 189, 248, 0.1)',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 10,
        marginBottom: 12
    },
    cajeroBadgeText: { fontSize: 12, fontWeight: '600', color: '#38BDF8' },

    rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 5 },
    rowLabel: { fontSize: 13, color: '#94A3B8' },
    rowValue: { fontSize: 13, color: '#F8FAFC', fontWeight: '500' },
    boldLabel: { fontSize: 13, fontWeight: 'bold', color: '#F8FAFC' },
    boldValue: { fontSize: 13, fontWeight: 'bold', color: '#F8FAFC' },
    mutedLabel: { fontSize: 12, color: '#64748B' },
    mutedValue: { fontSize: 12, color: '#64748B' },
    divider: { height: 1, backgroundColor: 'rgba(255,255,255,0.04)', marginVertical: 8 },
    subText: { fontSize: 11, color: '#64748B', marginTop: 2 },

    barTrack: { height: 5, backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 3, overflow: 'hidden', marginVertical: 4 },
    barFill: { height: '100%', backgroundColor: '#10B981', borderRadius: 3 },

    // Gráfica de Barras
    chartContainer: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-around',
        height: 140,
        paddingTop: 20
    },
    chartBarCol: { alignItems: 'center', flex: 1 },
    barAmountText: { fontSize: 9, color: '#94A3B8', marginBottom: 4 },
    barTrackVertical: { width: 14, height: 85, backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 7, justifyContent: 'flex-end', overflow: 'hidden' },
    barFillVertical: { width: '100%', backgroundColor: '#10B981', borderRadius: 7 },
    barDateLabel: { fontSize: 10, color: '#64748B', marginTop: 6 },

    // Tablas
    tableHeader: { flexDirection: 'row', paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)' },
    tableHeadCell: { fontSize: 10, fontWeight: 'bold', color: '#64748B' },
    tableRow: { flexDirection: 'row', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.02)' },
    tableCell: { fontSize: 12, color: '#F8FAFC' },

    // Órdenes
    orderCard: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: '#121826',
        borderRadius: 14,
        padding: 14,
        marginBottom: 8,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.04)'
    },
    orderCardLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    orderBadge: { backgroundColor: '#1E293B', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
    orderBadgeText: { fontSize: 12, fontWeight: 'bold', color: '#38BDF8' },
    orderTitle: { fontSize: 14, fontWeight: 'bold', color: '#F8FAFC' },
    orderDescuento: { fontSize: 11, color: '#EF4444', marginTop: 2 },
    orderCardRight: { alignItems: 'flex-end' },
    orderTotal: { fontSize: 15, fontWeight: 'bold', color: '#10B981' },
    verDetalleBtn: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 4 },
    verDetalleText: { fontSize: 11, color: '#10B981', fontWeight: '600' },

    emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 60 },
    emptyText: { color: '#64748B', fontSize: 13, marginTop: 10 },

    // Modales
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', alignItems: 'center', padding: 20 },
    modalBox: { width: '100%', backgroundColor: '#121826', borderRadius: 16, padding: 20 },
    modalCustomTitle: { fontSize: 16, fontWeight: 'bold', color: '#F8FAFC' },
    modalCustomSub: { fontSize: 12, color: '#64748B', marginBottom: 14 },
    inputLabel: { fontSize: 10, fontWeight: 'bold', color: '#94A3B8', marginBottom: 4 },
    input: { backgroundColor: '#0B0F19', color: '#F8FAFC', padding: 10, borderRadius: 8, marginBottom: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
    modalBtnsRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
    modalBtn: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
    modalBtnCancelText: { color: '#94A3B8', fontWeight: 'bold', fontSize: 13 },
    modalBtnConfirmText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 13 },

    modalOverlayBottom: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
    modalBottomContainer: { backgroundColor: '#0F172A', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 18, maxHeight: '80%' },
    modalBottomHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
    modalBottomTitle: { fontSize: 16, fontWeight: 'bold', color: '#F8FAFC' },
    modalBottomFolio: { fontSize: 12, color: '#38BDF8', fontWeight: 'bold' },
    closeBtn: { padding: 4 },
    heroTotalModal: { backgroundColor: '#182234', padding: 14, borderRadius: 12, alignItems: 'center', marginBottom: 14 },
    heroTotalModalLabel: { fontSize: 10, fontWeight: 'bold', color: '#94A3B8' },
    heroTotalModalValue: { fontSize: 26, fontWeight: 'bold', color: '#38BDF8', marginTop: 2 },
    sectionModalTitle: { fontSize: 11, fontWeight: 'bold', color: '#64748B', marginBottom: 6 },
    modalItemRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.03)' },
    modalQtyText: { fontSize: 12, fontWeight: 'bold', color: '#38BDF8', width: 24 },
    modalItemName: { flex: 1, fontSize: 12, color: '#F8FAFC' },
    modalItemTotal: { fontSize: 12, fontWeight: 'bold', color: '#F8FAFC' }
});

export default VentasScreen;