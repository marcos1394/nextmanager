import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    StatusBar,
    TouchableOpacity,
    ActivityIndicator,
    RefreshControl,
    Modal,
    TextInput,
    Dimensions
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { getDashboardReportes } from '../services/api';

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

const formatShortMoney = (val) => {
    const num = Number(val || 0);
    if (num >= 1000000) return `$${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `$${(num / 1000).toFixed(0)}k`;
    return `$${num}`;
};

const formatDateLabel = (dateStr) => {
    if (!dateStr) return '';
    try {
        const parts = dateStr.split('-');
        if (parts.length === 3) {
            const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
            return d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
        }
        return dateStr;
    } catch {
        return dateStr;
    }
};

const FILTROS = [
    { id: 'hoy', label: 'Hoy' },
    { id: '7d', label: '7d' },
    { id: '30d', label: '30d' },
    { id: 'mes', label: 'Mes' },
    { id: 'custom', label: 'Personalizado' }
];

// ------------------------------------------------------------------
// --- COMPONENTE PRINCIPAL ---
// ------------------------------------------------------------------
const ReportesScreen = ({ navigation }) => {
    const { user } = useAuth();
    const restaurantId = user?.restaurants?.[0]?.id;

    const [selectedFiltro, setSelectedFiltro] = useState('30d');
    const [fechaInicio, setFechaInicio] = useState('2026-08-01');
    const [fechaFin, setFechaFin] = useState('2026-09-03');
    const [modalCustomVisible, setModalCustomVisible] = useState(false);

    // Toggle en Productos: 'cantidad' vs 'monto'
    const [modoProducto, setModoProducto] = useState('cantidad');

    const [data, setData] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);

    const loadData = useCallback(async (silent = false) => {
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

            const res = await getDashboardReportes(restaurantId, params);
            if (res.data?.success && res.data?.data) {
                setData(res.data.data);
            }
        } catch (err) {
            console.error('[Reportes] Error al obtener métricas BI:', err.message);
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    }, [restaurantId, selectedFiltro, fechaInicio, fechaFin]);

    useFocusEffect(
        useCallback(() => {
            loadData();
        }, [loadData])
    );

    const onRefresh = () => {
        setIsRefreshing(true);
        loadData(true);
    };

    const handleSelectFiltro = (id) => {
        if (id === 'custom') {
            setModalCustomVisible(true);
        } else {
            setSelectedFiltro(id);
        }
    };

    const resumen = data?.resumen || {};
    const tendenciaDiaria = data?.tendencia_diaria || [];
    const productos = data?.productos || [];
    const estaciones = data?.estaciones || [];
    const porHora = data?.por_hora || [];
    const periodo = data?.periodo || {};

    // Métricas para normalización de gráficas
    const maxVentaDiaria = useMemo(() => {
        if (!tendenciaDiaria.length) return 1;
        return Math.max(...tendenciaDiaria.map(d => d.ventas), 1);
    }, [tendenciaDiaria]);

    const maxMontoEstacion = useMemo(() => {
        if (!estaciones.length) return 1;
        return Math.max(...estaciones.map(e => e.ventas), 1);
    }, [estaciones]);

    const maxVentaHora = useMemo(() => {
        if (!porHora.length) return 1;
        return Math.max(...porHora.map(h => h.ventas), 1);
    }, [porHora]);

    const productosOrdenados = useMemo(() => {
        return [...productos].sort((a, b) => {
            return modoProducto === 'cantidad' ? b.cantidad - a.cantidad : b.monto - a.monto;
        });
    }, [productos, modoProducto]);

    const maxProdMetric = useMemo(() => {
        if (!productosOrdenados.length) return 1;
        return modoProducto === 'cantidad'
            ? Math.max(...productosOrdenados.map(p => p.cantidad), 1)
            : Math.max(...productosOrdenados.map(p => p.monto), 1);
    }, [productosOrdenados, modoProducto]);

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <StatusBar barStyle="light-content" backgroundColor="#0B0F19" />

            {/* HEADER */}
            <View style={styles.header}>
                <View>
                    <Text style={styles.headerTitle}>Reportes</Text>
                    <Text style={styles.headerSubtitle}>Gráficos grandes y resumen numérico por periodo</Text>
                </View>
                <TouchableOpacity onPress={onRefresh} style={styles.refreshBtn}>
                    <Feather name="rotate-cw" size={15} color="#10B981" />
                    <Text style={styles.refreshBtnText}>Actualizar</Text>
                </TouchableOpacity>
            </View>

            {/* BARRA DE FILTROS */}
            <View style={styles.filtersBar}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filtersScroll}>
                    {FILTROS.map((f) => (
                        <TouchableOpacity
                            key={f.id}
                            style={[styles.chip, selectedFiltro === f.id && styles.chipActive]}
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
                    <Text style={styles.loadingText}>Calculando análisis BI de SoftRestaurant...</Text>
                </View>
            ) : (
                <ScrollView
                    style={styles.scrollArea}
                    contentContainerStyle={styles.scrollContent}
                    refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor="#10B981" />}
                >
                    {/* ------------------------------------------------------------- */}
                    {/* SECCIÓN 1: VENTAS DEL PERIODO (TENDENCIA DIARIA)              */}
                    {/* ------------------------------------------------------------- */}
                    <View style={styles.biCard}>
                        <View style={styles.cardHeaderRow}>
                            <View>
                                <Text style={styles.cardSectionTitle}>Ventas del periodo</Text>
                                <Text style={styles.periodDatesLabel}>
                                    {periodo.fecha_inicio} → {periodo.fecha_fin}
                                </Text>
                            </View>
                            <MaterialCommunityIcons name="chart-bell-curve-cumulative" size={22} color="#10B981" />
                        </View>

                        <Text style={styles.heroBigSales}>{formatMoney(resumen.ventas_totales)}</Text>

                        <View style={styles.kpiTrioRow}>
                            <View style={styles.kpiTrioItem}>
                                <Text style={styles.kpiTrioVal}>{resumen.operaciones || 0}</Text>
                                <Text style={styles.kpiTrioLabel}>OPERACIONES</Text>
                            </View>
                            <View style={styles.kpiTrioDivider} />
                            <View style={styles.kpiTrioItem}>
                                <Text style={styles.kpiTrioVal}>{formatMoney(resumen.ticket_promedio)}</Text>
                                <Text style={styles.kpiTrioLabel}>PROM. TICKET</Text>
                            </View>
                            <View style={styles.kpiTrioDivider} />
                            <View style={styles.kpiTrioItem}>
                                <Text style={[styles.kpiTrioVal, { color: resumen.descuento_total > 0 ? '#EF4444' : '#F8FAFC' }]}>
                                    {formatMoney(resumen.descuento_total)}
                                </Text>
                                <Text style={styles.kpiTrioLabel}>DESCUENTO TOTAL</Text>
                            </View>
                        </View>

                        {/* GRÁFICA DE BARRAS DIARIA */}
                        <Text style={[styles.miniHeader, { marginTop: 16 }]}>EVOLUCIÓN DIARIA</Text>
                        <ScrollView horizontal showsHorizontalScrollIndicator={true} style={styles.chartScroll}>
                            <View style={styles.chartBarsContainer}>
                                {tendenciaDiaria.map((d, idx) => {
                                    const hPercent = Math.max((d.ventas / maxVentaDiaria) * 100, 6);
                                    return (
                                        <View key={idx} style={styles.chartCol}>
                                            <Text style={styles.chartColAmount}>{formatShortMoney(d.ventas)}</Text>
                                            <View style={styles.barVerticalTrack}>
                                                <View style={[styles.barVerticalFill, { height: `${hPercent}%` }]} />
                                            </View>
                                            <Text style={styles.chartColDate}>{formatDateLabel(d.fecha)}</Text>
                                        </View>
                                    );
                                })}
                            </View>
                        </ScrollView>

                        {/* TABLA DESGLOSE DIARIO */}
                        <View style={styles.tableBlock}>
                            <View style={styles.tableHeader}>
                                <Text style={[styles.th, { flex: 1.2 }]}>DÍA</Text>
                                <Text style={[styles.th, { flex: 1.3, textAlign: 'right' }]}>VENTAS</Text>
                                <Text style={[styles.th, { flex: 1, textAlign: 'center' }]}>OPERACIONES</Text>
                                <Text style={[styles.th, { flex: 1.1, textAlign: 'right' }]}>DESCUENTOS</Text>
                            </View>
                            {tendenciaDiaria.map((row, idx) => (
                                <View key={idx} style={styles.tableRow}>
                                    <View style={{ flex: 1.2 }}>
                                        <Text style={styles.tdBold}>{formatDateLabel(row.fecha)}</Text>
                                        <Text style={styles.tdSub}>{row.fecha}</Text>
                                    </View>
                                    <Text style={[styles.tdBold, { flex: 1.3, textAlign: 'right', color: '#10B981' }]}>
                                        {formatMoney(row.ventas)}
                                    </Text>
                                    <Text style={[styles.td, { flex: 1, textAlign: 'center' }]}>
                                        {row.operaciones}
                                    </Text>
                                    <Text style={[styles.td, { flex: 1.1, textAlign: 'right' }]}>
                                        {formatMoney(row.descuentos)}
                                    </Text>
                                </View>
                            ))}
                        </View>
                    </View>

                    {/* ------------------------------------------------------------- */}
                    {/* SECCIÓN 2: PRODUCTOS (MIX DE VENTAS)                          */}
                    {/* ------------------------------------------------------------- */}
                    <View style={styles.biCard}>
                        <View style={styles.cardHeaderRow}>
                            <View>
                                <Text style={styles.cardSectionTitle}>Productos</Text>
                                <Text style={styles.periodDatesLabel}>Más vendidos por piezas y recaudación</Text>
                            </View>
                            <View style={styles.toggleRow}>
                                <TouchableOpacity
                                    style={[styles.toggleBtn, modoProducto === 'cantidad' && styles.toggleBtnActive]}
                                    onPress={() => setModoProducto('cantidad')}
                                >
                                    <Text style={[styles.toggleBtnText, modoProducto === 'cantidad' && styles.toggleBtnTextActive]}>
                                        Cantidad
                                    </Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={[styles.toggleBtn, modoProducto === 'monto' && styles.toggleBtnActive]}
                                    onPress={() => setModoProducto('monto')}
                                >
                                    <Text style={[styles.toggleBtnText, modoProducto === 'monto' && styles.toggleBtnTextActive]}>
                                        Monto
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        </View>

                        {/* RANKING TOP BARS */}
                        <View style={{ marginTop: 12 }}>
                            {productosOrdenados.slice(0, 10).map((prod, idx) => {
                                const currentVal = modoProducto === 'cantidad' ? prod.cantidad : prod.monto;
                                const barWidth = Math.max((currentVal / maxProdMetric) * 100, 4);
                                return (
                                    <View key={idx} style={styles.rankedItem}>
                                        <View style={styles.rankedHeader}>
                                            <Text style={styles.rankedName} numberOfLines={1}>
                                                {idx + 1}. {prod.producto}
                                            </Text>
                                            <Text style={styles.rankedAmount}>
                                                {modoProducto === 'cantidad' ? `${prod.cantidad} pzas` : formatMoney(prod.monto)}
                                            </Text>
                                        </View>
                                        <View style={styles.rankTrack}>
                                            <View style={[styles.rankFill, { width: `${barWidth}%` }]} />
                                        </View>
                                    </View>
                                );
                            })}
                        </View>

                        {/* TABLA DE PRODUCTOS */}
                        <View style={[styles.tableBlock, { marginTop: 14 }]}>
                            <View style={styles.tableHeader}>
                                <Text style={[styles.th, { flex: 2 }]}>PRODUCTO</Text>
                                <Text style={[styles.th, { flex: 0.8, textAlign: 'center' }]}>CANT.</Text>
                                <Text style={[styles.th, { flex: 1.2, textAlign: 'right' }]}>MONTO</Text>
                            </View>
                            {productosOrdenados.map((p, idx) => (
                                <View key={idx} style={styles.tableRow}>
                                    <View style={{ flex: 2, paddingRight: 6 }}>
                                        <Text style={styles.tdBold} numberOfLines={1}>{p.producto}</Text>
                                        <Text style={styles.tdSub}>{p.codigo}</Text>
                                    </View>
                                    <Text style={[styles.td, { flex: 0.8, textAlign: 'center' }]}>{p.cantidad}</Text>
                                    <Text style={[styles.tdBold, { flex: 1.2, textAlign: 'right' }]}>
                                        {formatMoney(p.monto)}
                                    </Text>
                                </View>
                            ))}
                        </View>
                    </View>

                    {/* ------------------------------------------------------------- */}
                    {/* SECCIÓN 3: ESTACIONES (PUNTOS DE SERVICIO)                    */}
                    {/* ------------------------------------------------------------- */}
                    <View style={styles.biCard}>
                        <View style={styles.cardHeaderRow}>
                            <View>
                                <Text style={styles.cardSectionTitle}>Estaciones</Text>
                                <Text style={styles.periodDatesLabel}>Ventas por punto de servicio POS</Text>
                            </View>
                            <MaterialCommunityIcons name="desktop-mac-dashboard" size={22} color="#38BDF8" />
                        </View>

                        <Text style={styles.heroBigSales}>{formatMoney(resumen.ventas_totales)}</Text>

                        <View style={styles.kpiDualBox}>
                            <View style={styles.kpiDualItem}>
                                <Text style={styles.kpiDualVal}>{resumen.operaciones || 0}</Text>
                                <Text style={styles.kpiDualLabel}>TICKETS TOTALES</Text>
                            </View>
                            <View style={styles.kpiTrioDivider} />
                            <View style={styles.kpiDualItem}>
                                <Text style={[styles.kpiDualVal, { color: '#38BDF8' }]}>{estaciones.length}</Text>
                                <Text style={styles.kpiDualLabel}>TERMINALES ACTIVAS</Text>
                            </View>
                        </View>

                        {/* BARRAS POR ESTACIÓN */}
                        <View style={{ marginTop: 12 }}>
                            {estaciones.map((est, idx) => {
                                const wPercent = Math.max((est.ventas / maxMontoEstacion) * 100, 4);
                                return (
                                    <View key={idx} style={styles.rankedItem}>
                                        <View style={styles.rankedHeader}>
                                            <Text style={styles.rankedName}>{est.estacion}</Text>
                                            <Text style={styles.rankedAmount}>{formatMoney(est.ventas)}</Text>
                                        </View>
                                        <View style={styles.rankTrack}>
                                            <View style={[styles.rankFill, { width: `${wPercent}%`, backgroundColor: '#38BDF8' }]} />
                                        </View>
                                        <Text style={styles.subNote}>{est.tickets} tickets procesados</Text>
                                    </View>
                                );
                            })}
                        </View>

                        {/* TABLA ESTACIONES */}
                        <View style={[styles.tableBlock, { marginTop: 10 }]}>
                            <View style={styles.tableHeader}>
                                <Text style={[styles.th, { flex: 2 }]}>ESTACIÓN</Text>
                                <Text style={[styles.th, { flex: 1.2, textAlign: 'right' }]}>VENTAS</Text>
                                <Text style={[styles.th, { flex: 1, textAlign: 'right' }]}>TICKETS</Text>
                            </View>
                            {estaciones.map((e, idx) => (
                                <View key={idx} style={styles.tableRow}>
                                    <Text style={[styles.tdBold, { flex: 2 }]}>{e.estacion}</Text>
                                    <Text style={[styles.tdBold, { flex: 1.2, textAlign: 'right', color: '#38BDF8' }]}>
                                        {formatMoney(e.ventas)}
                                    </Text>
                                    <Text style={[styles.td, { flex: 1, textAlign: 'right' }]}>{e.tickets}</Text>
                                </View>
                            ))}
                        </View>
                    </View>

                    {/* ------------------------------------------------------------- */}
                    {/* SECCIÓN 4: OPERACIÓN POR HORA                                */}
                    {/* ------------------------------------------------------------- */}
                    <View style={styles.biCard}>
                        <View style={styles.cardHeaderRow}>
                            <View>
                                <Text style={styles.cardSectionTitle}>Por hora</Text>
                                <Text style={styles.periodDatesLabel}>Curva horaria de clientes y consumo</Text>
                            </View>
                            <MaterialCommunityIcons name="clock-outline" size={22} color="#FDB813" />
                        </View>

                        <Text style={styles.heroBigSales}>{formatMoney(resumen.ventas_totales)}</Text>

                        <View style={styles.kpiTrioRow}>
                            <View style={styles.kpiTrioItem}>
                                <Text style={styles.kpiTrioVal}>{resumen.operaciones || 0}</Text>
                                <Text style={styles.kpiTrioLabel}>CLIENTES</Text>
                            </View>
                            <View style={styles.kpiTrioDivider} />
                            <View style={styles.kpiTrioItem}>
                                <Text style={styles.kpiTrioVal}>{formatMoney(resumen.ticket_promedio)}</Text>
                                <Text style={styles.kpiTrioLabel}>TICKET PROMEDIO</Text>
                            </View>
                            <View style={styles.kpiTrioDivider} />
                            <View style={styles.kpiTrioItem}>
                                <Text style={[styles.kpiTrioVal, { color: '#FDB813' }]}>{porHora.length}</Text>
                                <Text style={styles.kpiTrioLabel}>HORAS ACTIVAS</Text>
                            </View>
                        </View>

                        {/* GRÁFICA DE BARRAS HORARIA */}
                        <Text style={[styles.miniHeader, { marginTop: 16 }]}>AFLUENCIA HORARIA</Text>
                        <ScrollView horizontal showsHorizontalScrollIndicator={true} style={styles.chartScroll}>
                            <View style={styles.chartBarsContainer}>
                                {porHora.map((h, idx) => {
                                    const hPercent = Math.max((h.ventas / maxVentaHora) * 100, 6);
                                    return (
                                        <View key={idx} style={styles.chartCol}>
                                            <Text style={styles.chartColAmount}>{formatShortMoney(h.ventas)}</Text>
                                            <View style={styles.barVerticalTrack}>
                                                <View style={[styles.barVerticalFill, { height: `${hPercent}%`, backgroundColor: '#FDB813' }]} />
                                            </View>
                                            <Text style={styles.chartColDate}>{h.hora_label}</Text>
                                        </View>
                                    );
                                })}
                            </View>
                        </ScrollView>

                        {/* TABLA HORARIA */}
                        <View style={styles.tableBlock}>
                            <View style={styles.tableHeader}>
                                <Text style={[styles.th, { flex: 1 }]}>HORA</Text>
                                <Text style={[styles.th, { flex: 1, textAlign: 'center' }]}>CLIENTES</Text>
                                <Text style={[styles.th, { flex: 1.2, textAlign: 'right' }]}>VENTAS</Text>
                                <Text style={[styles.th, { flex: 1.2, textAlign: 'right' }]}>TICKET PROM.</Text>
                            </View>
                            {porHora.map((hr, idx) => (
                                <View key={idx} style={styles.tableRow}>
                                    <Text style={[styles.tdBold, { flex: 1 }]}>{hr.hora_label}</Text>
                                    <Text style={[styles.td, { flex: 1, textAlign: 'center' }]}>{hr.operaciones}</Text>
                                    <Text style={[styles.tdBold, { flex: 1.2, textAlign: 'right', color: '#FDB813' }]}>
                                        {formatMoney(hr.ventas)}
                                    </Text>
                                    <Text style={[styles.td, { flex: 1.2, textAlign: 'right' }]}>
                                        {formatMoney(hr.ticket_promedio)}
                                    </Text>
                                </View>
                            ))}
                        </View>
                    </View>

                    <View style={{ height: 30 }} />
                </ScrollView>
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
                        <Text style={styles.modalCustomTitle}>Rango Personalizado</Text>
                        <Text style={styles.modalCustomSub}>Formato requerido: AAAA-MM-DD</Text>

                        <Text style={styles.inputLabel}>FECHA INICIO</Text>
                        <TextInput
                            style={styles.input}
                            value={fechaInicio}
                            onChangeText={setFechaInicio}
                            placeholder="2026-08-01"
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
                                onPress={() => {
                                    setModalCustomVisible(false);
                                    setSelectedFiltro('custom');
                                }}
                            >
                                <Text style={styles.modalBtnConfirmText}>Consultar</Text>
                            </TouchableOpacity>
                        </View>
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
    scrollContent: { paddingHorizontal: 16, paddingBottom: 20 },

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

    filtersBar: { marginBottom: 12 },
    filtersScroll: { paddingHorizontal: 16, gap: 8 },
    chip: {
        paddingHorizontal: 14,
        paddingVertical: 7,
        borderRadius: 10,
        backgroundColor: '#121826',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.06)'
    },
    chipActive: { backgroundColor: '#10B981', borderColor: '#10B981' },
    chipText: { fontSize: 12, color: '#94A3B8', fontWeight: '600' },
    chipTextActive: { color: '#FFFFFF', fontWeight: 'bold' },

    biCard: {
        backgroundColor: '#121826',
        borderRadius: 18,
        padding: 16,
        marginBottom: 14,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.06)'
    },
    cardHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
    cardSectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#F8FAFC' },
    periodDatesLabel: { fontSize: 11, color: '#64748B', marginTop: 2 },
    heroBigSales: { fontSize: 32, fontWeight: '900', color: '#FFFFFF', marginVertical: 6 },

    kpiTrioRow: {
        flexDirection: 'row',
        backgroundColor: '#0B0F19',
        borderRadius: 12,
        paddingVertical: 12,
        alignItems: 'center',
        justifyContent: 'space-around',
        marginTop: 6
    },
    kpiTrioItem: { alignItems: 'center', flex: 1 },
    kpiTrioVal: { fontSize: 15, fontWeight: 'bold', color: '#F8FAFC' },
    kpiTrioLabel: { fontSize: 9, color: '#64748B', marginTop: 3, fontWeight: 'bold' },
    kpiTrioDivider: { width: 1, height: 24, backgroundColor: 'rgba(255,255,255,0.06)' },

    kpiDualBox: {
        flexDirection: 'row',
        backgroundColor: '#0B0F19',
        borderRadius: 12,
        paddingVertical: 12,
        alignItems: 'center',
        justifyContent: 'space-around',
        marginTop: 6
    },
    kpiDualItem: { alignItems: 'center', flex: 1 },
    kpiDualVal: { fontSize: 18, fontWeight: 'bold', color: '#F8FAFC' },
    kpiDualLabel: { fontSize: 9, color: '#64748B', marginTop: 3, fontWeight: 'bold' },

    miniHeader: { fontSize: 10, fontWeight: '800', color: '#64748B', letterSpacing: 0.5, marginBottom: 8 },

    // Gráfica de Barras Verticales Horizontales
    chartScroll: { marginVertical: 4 },
    chartBarsContainer: { flexDirection: 'row', alignItems: 'flex-end', height: 135, paddingVertical: 6, gap: 12 },
    chartCol: { alignItems: 'center', width: 44 },
    chartColAmount: { fontSize: 9, color: '#94A3B8', marginBottom: 4 },
    barVerticalTrack: { width: 14, height: 80, backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 6, justifyContent: 'flex-end', overflow: 'hidden' },
    barVerticalFill: { width: '100%', backgroundColor: '#10B981', borderRadius: 6 },
    chartColDate: { fontSize: 10, color: '#64748B', marginTop: 6, fontWeight: '600' },

    // Tablas
    tableBlock: { marginTop: 14, backgroundColor: '#0B0F19', borderRadius: 12, padding: 10 },
    tableHeader: { flexDirection: 'row', paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)' },
    th: { fontSize: 10, fontWeight: 'bold', color: '#64748B' },
    tableRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.02)' },
    td: { fontSize: 12, color: '#CBD5E1' },
    tdBold: { fontSize: 12, fontWeight: 'bold', color: '#F8FAFC' },
    tdSub: { fontSize: 10, color: '#64748B' },

    // Toggle en Productos
    toggleRow: { flexDirection: 'row', backgroundColor: '#0B0F19', borderRadius: 8, padding: 2 },
    toggleBtn: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
    toggleBtnActive: { backgroundColor: '#1E293B' },
    toggleBtnText: { fontSize: 11, color: '#64748B', fontWeight: 'bold' },
    toggleBtnTextActive: { color: '#F8FAFC' },

    // Barras de Progreso / Ranking
    rankedItem: { marginBottom: 10 },
    rankedHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
    rankedName: { fontSize: 12, fontWeight: '600', color: '#F8FAFC', flex: 1, paddingRight: 8 },
    rankedAmount: { fontSize: 12, fontWeight: 'bold', color: '#10B981' },
    rankTrack: { height: 6, backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 3, overflow: 'hidden' },
    rankFill: { height: '100%', backgroundColor: '#10B981', borderRadius: 3 },
    subNote: { fontSize: 10, color: '#64748B', marginTop: 2 },

    // Modal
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

export default ReportesScreen;