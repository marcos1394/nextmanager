import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    StatusBar,
    Animated,
    Dimensions,
    TouchableOpacity,
    ScrollView,
    ActivityIndicator,
    RefreshControl
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { getDashboardCorteCompleto } from '../services/api';
import { usePosStream } from '../hooks/usePosStream';

const { width } = Dimensions.get('window');

// ------------------------------------------------------------------
// --- HELPERS ---
// ------------------------------------------------------------------
const formatMoney = (amount) => {
    return '$' + Number(amount || 0).toLocaleString('es-MX', {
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

// ------------------------------------------------------------------
// --- SUBCOMPONENTES DE DISEÑO ---
// ------------------------------------------------------------------

const StatPill = ({ icon, label, value, color = '#10B981' }) => (
    <View style={styles.pillContainer}>
        <View style={[styles.pillIcon, { backgroundColor: `${color}15` }]}>
            <MaterialCommunityIcons name={icon} size={15} color={color} />
        </View>
        <View style={{ flex: 1 }}>
            <Text style={styles.pillValue} numberOfLines={1}>{value}</Text>
            <Text style={styles.pillLabel} numberOfLines={1}>{label}</Text>
        </View>
    </View>
);

const CashFlowRow = ({ label, value, type = 'neutral' }) => {
    let textStyle = styles.flowNeutral;
    let prefix = '';

    if (type === 'in') {
        textStyle = styles.flowPositive;
        prefix = '+ ';
    } else if (type === 'out') {
        textStyle = styles.flowNegative;
        prefix = '- ';
    }

    return (
        <View style={styles.flowRow}>
            <Text style={styles.flowLabel}>{label}</Text>
            <Text style={[styles.flowValue, textStyle]}>
                {prefix}{formatMoney(value)}
            </Text>
        </View>
    );
};

const ChannelProgressBar = ({ title, tickets, amount, percentage, color }) => (
    <View style={styles.channelItem}>
        <View style={styles.channelHeader}>
            <View style={styles.channelTitleBox}>
                <View style={[styles.colorDot, { backgroundColor: color }]} />
                <Text style={styles.channelTitle}>{title}</Text>
                <Text style={styles.channelTickets}>({tickets} tickets)</Text>
            </View>
            <Text style={styles.channelAmount}>{formatMoney(amount)}</Text>
        </View>
        <View style={styles.trackBackground}>
            <View style={[styles.trackFill, { width: `${Math.min(percentage, 100)}%`, backgroundColor: color }]} />
        </View>
        <Text style={styles.percentageText}>{percentage}% del turno</Text>
    </View>
);

// ------------------------------------------------------------------
// --- COMPONENTE PRINCIPAL ---
// ------------------------------------------------------------------

const MonitorScreen = ({ navigation }) => {
    const { user } = useAuth();
    const [corte, setCorte] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [isLive, setIsLive] = useState(true);
    const [error, setError] = useState(null);

    const pulseAnim = useRef(new Animated.Value(1)).current;

    const hasRestaurant = Boolean(user?.restaurants && user.restaurants.length > 0);
    const restaurantId = hasRestaurant ? user.restaurants[0].id : null;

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

    const fetchData = useCallback(async (silent = false) => {
        if (!restaurantId) {
            setIsLoading(false);
            return;
        }

        try {
            if (!silent) setError(null);
            const res = await getDashboardCorteCompleto(restaurantId);
            if (res.data?.success && res.data?.data) {
                setCorte(res.data.data);
            }
        } catch (err) {
            if (!silent) {
                setError("Error al sincronizar con el punto de venta.");
            }
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    }, [restaurantId]);

    useFocusEffect(
        useCallback(() => {
            fetchData();

            let interval;
            if (isLive && restaurantId) {
                interval = setInterval(() => fetchData(true), 45000);
            }
            return () => {
                if (interval) clearInterval(interval);
            };
        }, [isLive, restaurantId, fetchData])
    );

    const handleStreamUpdate = useCallback(() => {
        fetchData(true);
    }, [fetchData]);

    usePosStream(isLive ? restaurantId : null, handleStreamUpdate);

    const onRefresh = useCallback(() => {
        setIsRefreshing(true);
        fetchData();
    }, [fetchData]);

    if (isLoading && !isRefreshing) {
        return (
            <View style={styles.loadingContainer}>
                <StatusBar barStyle="light-content" backgroundColor="#0B0F19" />
                <ActivityIndicator size="large" color="#10B981" />
                <Text style={styles.loadingText}>Cargando corte de turno...</Text>
            </View>
        );
    }

    if (!hasRestaurant) {
        return (
            <SafeAreaView style={styles.container} edges={['top']}>
                <StatusBar barStyle="light-content" backgroundColor="#0B0F19" />
                <View style={styles.emptyContainer}>
                    <MaterialCommunityIcons name="store-remove-outline" size={70} color="#334155" />
                    <Text style={styles.emptyTitle}>Sin Sucursal Asignada</Text>
                    <Text style={styles.emptySubtitle}>Vincula un restaurante en tu cuenta para monitorear el turno.</Text>
                    <TouchableOpacity style={styles.linkButton} onPress={() => navigation.navigate('Settings')}>
                        <Text style={styles.linkButtonText}>Ir a Configuración</Text>
                    </TouchableOpacity>
                </View>
            </SafeAreaView>
        );
    }

    const res = corte?.resumen || {};
    const caja = corte?.caja || {};
    const cat = corte?.categorias || {};
    const cuentas = corte?.cuentas || {};
    const prods = corte?.productos || {};
    const servicios = corte?.tipos_servicio || [];
    const formasPago = corte?.formas_pago || [];
    const topMeseros = corte?.top_meseros || [];

    const isTurnoAbierto = (res.estado || 'ABIERTO') === 'ABIERTO';

    const getChannelColor = (servicio) => {
        if (servicio === 'Comedor') return '#10B981';
        if (servicio === 'Domicilio') return '#F59E0B';
        return '#38BDF8';
    };

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <StatusBar barStyle="light-content" backgroundColor="#0B0F19" />

            {/* --- TOP BAR DE NAVEGACIÓN --- */}
            <View style={styles.topNav}>
                <View style={styles.topNavBrand}>
                    <View style={styles.brandIconCircle}>
                        <MaterialCommunityIcons name="point-of-sale" size={20} color="#10B981" />
                    </View>
                    <View>
                        <Text style={styles.brandName}>Corte de Turno</Text>
                        <Text style={styles.brandShift}>Turno #{res.idturno || '—'} • {res.cajero || 'Caja'}</Text>
                    </View>
                </View>

                <View style={styles.topNavActions}>
                    <TouchableOpacity onPress={onRefresh} style={styles.iconActionBtn}>
                        <Feather name="rotate-cw" size={15} color="#94A3B8" />
                    </TouchableOpacity>

                    <TouchableOpacity onPress={() => setIsLive(!isLive)} style={styles.liveBadge}>
                        <Animated.View style={[styles.liveDot, { transform: [{ scale: pulseAnim }], backgroundColor: isLive ? '#10B981' : '#64748B' }]} />
                        <Text style={[styles.liveBadgeText, { color: isLive ? '#10B981' : '#64748B' }]}>
                            {isLive ? 'VIVO' : 'PAUSA'}
                        </Text>
                    </TouchableOpacity>
                </View>
            </View>

            <ScrollView
                style={styles.contentScroll}
                contentContainerStyle={styles.scrollPadding}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor="#10B981" />
                }
            >
                {/* --- BANNER DE ESTADO DEL TURNO Y FECHAS --- */}
                <View style={[styles.turnoBanner, isTurnoAbierto ? styles.bannerAbierto : styles.bannerCerrado]}>
                    <View style={styles.bannerTopRow}>
                        <View style={styles.badgeRow}>
                            <View style={[styles.statusDot, { backgroundColor: isTurnoAbierto ? '#10B981' : '#EF4444' }]} />
                            <Text style={[styles.statusBadgeText, { color: isTurnoAbierto ? '#10B981' : '#EF4444' }]}>
                                {isTurnoAbierto ? 'TURNO EN CURSO' : 'TURNO CERRADO'}
                            </Text>
                            <Text style={styles.turnoIdBadgeText}>#{res.idturno || '—'}</Text>
                        </View>

                        <Text style={styles.cajeroBadgeText}>{res.cajero || 'Caja Principal'}</Text>
                    </View>

                    <View style={styles.fechasRow}>
                        <View style={styles.fechaCol}>
                            <Text style={styles.fechaLabel}>APERTURA</Text>
                            <Text style={styles.fechaVal}>{formatDateTime(res.apertura)}</Text>
                        </View>

                        {!isTurnoAbierto && (
                            <View style={[styles.fechaCol, { alignItems: 'flex-end' }]}>
                                <Text style={styles.fechaLabel}>CIERRE</Text>
                                <Text style={styles.fechaVal}>{formatDateTime(res.cierre)}</Text>
                            </View>
                        )}
                    </View>

                    {!isTurnoAbierto && (
                        <View style={styles.avisoCerradoBox}>
                            <Feather name="alert-circle" size={14} color="#F59E0B" />
                            <Text style={styles.avisoCerradoText}>
                                No hay turno abierto actualmente en SoftRestaurant. Mostrando datos históricos del último corte de caja.
                            </Text>
                        </View>
                    )}
                </View>

                {/* --- 1. HERO FINANCIERO (VENTA TOTAL) --- */}
                <LinearGradient
                    colors={['#10B98118', '#0F172A', '#0B0F19']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.heroCard}
                >
                    <View style={styles.heroHeader}>
                        <Text style={styles.heroPreTitle}>VENTA DEL TURNO</Text>
                        <View style={styles.orderBadge}>
                            <Text style={styles.orderBadgeText}>{res.ordenes_turno || 0} órdenes</Text>
                        </View>
                    </View>

                    <Text style={styles.heroBigAmount}>{formatMoney(res.ventas_turno)}</Text>

                    <View style={styles.heroPillsRow}>
                        <StatPill
                            icon="receipt"
                            label="Ticket Prom."
                            value={formatMoney(res.ticket_promedio)}
                            color="#38BDF8"
                        />
                        <StatPill
                            icon="account-group"
                            label="Comensales"
                            value={`${res.comensales || 0} pax`}
                            color="#FDB813"
                        />
                        <StatPill
                            icon="table-chair"
                            label="Mesas Vivas"
                            value={`${res.mesas_activas || 0} activas`}
                            color="#A855F7"
                        />
                    </View>
                </LinearGradient>

                {/* --- 2. CONCILIACIÓN DE CAJA (ARQUEO) --- */}
                <View style={styles.sectionCard}>
                    <View style={styles.sectionTitleRow}>
                        <MaterialCommunityIcons name="cash-register" size={18} color="#10B981" />
                        <Text style={styles.sectionHeaderTitle}>Arqueo & Flujo de Caja</Text>
                    </View>

                    {/* Tarjetas Duales: Efectivo en Cajón vs Saldo Total */}
                    <View style={styles.dualKpiGrid}>
                        <View style={[styles.dualKpiBox, { borderColor: '#10B98140' }]}>
                            <Text style={styles.dualKpiLabel}>EFECTIVO EN CAJÓN</Text>
                            <Text style={[styles.dualKpiValue, { color: '#10B981' }]}>{formatMoney(caja.efectivo_final)}</Text>
                            <Text style={styles.dualKpiSub}>Fondo + Ventas - Retiros</Text>
                        </View>
                        <View style={[styles.dualKpiBox, { borderColor: '#38BDF840' }]}>
                            <Text style={styles.dualKpiLabel}>SALDO TOTAL TURNO</Text>
                            <Text style={[styles.dualKpiValue, { color: '#38BDF8' }]}>{formatMoney(caja.saldo_final)}</Text>
                            <Text style={styles.dualKpiSub}>Efectivo + Tarjetas</Text>
                        </View>
                    </View>

                    <Text style={styles.subCategoryHeader}>MOVIMIENTOS REGISTRADOS</Text>
                    <CashFlowRow label="Fondo Inicial" value={caja.fondo_inicial} type="in" />
                    <CashFlowRow label="Ventas Efectivo" value={caja.ventas_efectivo} type="in" />
                    <CashFlowRow label="Ventas Tarjeta" value={caja.ventas_tarjeta} type="in" />
                    <CashFlowRow label="Depósitos a Caja" value={caja.depositos} type="in" />
                    <CashFlowRow label="Retiros de Caja" value={caja.retiros} type="out" />
                    <CashFlowRow label="Propinas Pagadas" value={caja.propinas_pagadas} type="out" />

                    {/* Declaración de Cajero */}
                    <View style={styles.declaradoDrawer}>
                        <View style={styles.declaradoHeader}>
                            <Text style={styles.declaradoTitle}>DECLARADO POR CAJERO</Text>
                            <Text style={styles.declaradoTotal}>{formatMoney(caja.declarado?.total)}</Text>
                        </View>
                        <View style={styles.declaradoRow}>
                            <Text style={styles.declaradoSub}>Efec: {formatMoney(caja.declarado?.efectivo)}</Text>
                            <Text style={styles.declaradoSub}>Tarj: {formatMoney(caja.declarado?.tarjeta)}</Text>
                        </View>
                    </View>
                </View>

                {/* --- 3. CANALES DE SERVICIO & FORMAS DE PAGO --- */}
                <View style={styles.sectionCard}>
                    <View style={styles.sectionTitleRow}>
                        <MaterialCommunityIcons name="chart-pie" size={18} color="#38BDF8" />
                        <Text style={styles.sectionHeaderTitle}>Canales y Formas de Pago</Text>
                    </View>

                    {/* Canales (Comedor, Domicilio, Rápido) */}
                    <View style={styles.channelsContainer}>
                        {servicios.map((s, idx) => (
                            <ChannelProgressBar
                                key={idx}
                                title={s.servicio}
                                tickets={s.tickets}
                                amount={s.total}
                                percentage={s.porcentaje}
                                color={getChannelColor(s.servicio)}
                            />
                        ))}
                    </View>

                    <View style={styles.innerDivider} />

                    {/* Desglose de Métodos de Pago */}
                    <Text style={styles.subCategoryHeader}>DESGLOSE DE COBROS</Text>
                    {formasPago.length > 0 ? (
                        <View style={styles.paymentMethodsGrid}>
                            {formasPago.map((fp, idx) => (
                                <View key={idx} style={styles.paymentMethodItem}>
                                    <View style={styles.paymentMethodIconBox}>
                                        <MaterialCommunityIcons
                                            name={fp.forma.includes('TARJ') || fp.forma.includes('VISA') || fp.forma.includes('MC') ? 'credit-card' : 'cash'}
                                            size={16}
                                            color="#E2E8F0"
                                        />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={styles.paymentMethodName}>{fp.forma}</Text>
                                        <Text style={styles.paymentMethodTickets}>{fp.tickets} tickets</Text>
                                    </View>
                                    <Text style={styles.paymentMethodAmount}>{formatMoney(fp.total)}</Text>
                                </View>
                            ))}
                        </View>
                    ) : (
                        <View style={styles.emptySectionBox}>
                            <Feather name="clock" size={13} color="#64748B" />
                            <Text style={styles.emptySectionText}>Sin cobros registrados aún (cuentas activas en consumo)</Text>
                        </View>
                    )}

                    <View style={styles.innerDivider} />

                    {/* Categorías Sin IVA */}
                    <Text style={styles.subCategoryHeader}>VENTA POR CATEGORÍA (SIN IMPUESTOS)</Text>
                    <View style={styles.catRow}>
                        <Text style={styles.catLabel}>Alimentos</Text>
                        <Text style={styles.catValue}>{formatMoney(cat.alimentos)}</Text>
                    </View>
                    <View style={styles.catRow}>
                        <Text style={styles.catLabel}>Bebidas</Text>
                        <Text style={styles.catValue}>{formatMoney(cat.bebidas)}</Text>
                    </View>
                    <View style={styles.catRow}>
                        <Text style={styles.catLabel}>Otros Conceptos</Text>
                        <Text style={styles.catValue}>{formatMoney(cat.otros)}</Text>
                    </View>
                    <View style={[styles.catRow, { opacity: 0.6 }]}>
                        <Text style={styles.catLabel}>IVA Trasladado</Text>
                        <Text style={styles.catValue}>{formatMoney(cat.iva_incluido)}</Text>
                    </View>
                </View>

                {/* --- 4. AUDITORÍA & FOLIOS & STAFF --- */}
                <View style={styles.sectionCard}>
                    <View style={styles.sectionTitleRow}>
                        <MaterialCommunityIcons name="shield-check-outline" size={18} color="#FDB813" />
                        <Text style={styles.sectionHeaderTitle}>Auditoría y Control del Turno</Text>
                    </View>

                    {/* Rango de Folios y Comensales */}
                    <View style={styles.auditGrid}>
                        <View style={styles.auditBox}>
                            <Text style={styles.auditBoxLabel}>FOLIO INICIAL</Text>
                            <Text style={styles.auditBoxValue}>#{cuentas.folio_inicial || '0'}</Text>
                        </View>
                        <View style={styles.auditBox}>
                            <Text style={styles.auditBoxLabel}>FOLIO FINAL</Text>
                            <Text style={styles.auditBoxValue}>#{cuentas.folio_final || '0'}</Text>
                        </View>
                    </View>

                    {/* Indicadores de Auditoría Operativa */}
                    <Text style={[styles.subCategoryHeader, { marginTop: 12 }]}>INCIDENCIAS Y BITÁCORA POS</Text>
                    <View style={styles.auditGrid}>
                        <View style={styles.auditBox}>
                            <Text style={styles.auditBoxLabel}>CUENTAS CANCELADAS</Text>
                            <Text style={[styles.auditBoxValue, { color: (cuentas.canceladas || 0) > 0 ? '#EF4444' : '#10B981' }]}>
                                {cuentas.canceladas || 0}
                            </Text>
                        </View>
                        <View style={styles.auditBox}>
                            <Text style={styles.auditBoxLabel}>PROD. CANCELADOS</Text>
                            <Text style={[styles.auditBoxValue, { color: (cuentas.productos_cancelados || 0) > 0 ? '#EF4444' : '#10B981' }]}>
                                {cuentas.productos_cancelados || 0}
                                {(cuentas.productos_cancelados_monto || 0) > 0 ? ` (${formatMoney(cuentas.productos_cancelados_monto)})` : ''}
                            </Text>
                        </View>
                        <View style={styles.auditBox}>
                            <Text style={styles.auditBoxLabel}>REIMPRESIONES</Text>
                            <Text style={[styles.auditBoxValue, { color: (cuentas.reimpresiones || 0) > 0 ? '#F59E0B' : '#F8FAFC' }]}>
                                {cuentas.reimpresiones || 0}
                            </Text>
                        </View>
                        <View style={styles.auditBox}>
                            <Text style={styles.auditBoxLabel}>REAPERTURA CUENTAS</Text>
                            <Text style={[styles.auditBoxValue, { color: (cuentas.reaperturas || 0) > 0 ? '#F59E0B' : '#F8FAFC' }]}>
                                {cuentas.reaperturas || 0}
                            </Text>
                        </View>
                    </View>

                    {/* Desempeño Staff / Meseros */}
                    <Text style={[styles.subCategoryHeader, { marginTop: 16 }]}>PRODUCCIÓN POR PERSONAL</Text>
                    {topMeseros.map((m, idx) => (
                        <View key={idx} style={styles.staffRow}>
                            <View style={styles.staffAvatar}>
                                <Text style={styles.staffAvatarText}>{m.mesero.charAt(0)}</Text>
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.staffName}>{m.mesero}</Text>
                                <Text style={styles.staffTickets}>{m.tickets} tickets procesados</Text>
                            </View>
                            <Text style={styles.staffAmount}>{formatMoney(m.total)}</Text>
                        </View>
                    ))}
                </View>

                {/* --- 5. MIX DE PRODUCTOS Y FAMILIAS --- */}
                <View style={styles.sectionCard}>
                    <View style={styles.sectionTitleRow}>
                        <MaterialCommunityIcons name="fire" size={18} color="#EF4444" />
                        <View style={{ flex: 1 }}>
                            <Text style={styles.sectionHeaderTitle}>Artículos Más Vendidos</Text>
                            <Text style={styles.sectionHeaderSub}>
                                {prods.total_unidades || 0} unidades desplazadas • {formatMoney(prods.total_dinero)}
                            </Text>
                        </View>
                    </View>

                    {/* Lista de Artículos Top */}
                    <View style={styles.productsList}>
                        {(prods.items || []).map((item, idx) => (
                            <View key={idx} style={styles.productRow}>
                                <View style={styles.productRankCircle}>
                                    <Text style={styles.productRankText}>#{idx + 1}</Text>
                                </View>
                                <View style={{ flex: 1, paddingHorizontal: 10 }}>
                                    <Text style={styles.productName} numberOfLines={1}>{item.producto}</Text>
                                    <Text style={styles.productCategory}>{item.codigo} • {item.grupo}</Text>
                                </View>
                                <View style={{ alignItems: 'flex-end' }}>
                                    <Text style={styles.productAmount}>{formatMoney(item.total)}</Text>
                                    <Text style={styles.productUnits}>{item.piezas} pzas</Text>
                                </View>
                            </View>
                        ))}
                    </View>

                    <View style={styles.innerDivider} />

                    {/* Ventas por Familias / Grupos */}
                    <Text style={styles.subCategoryHeader}>TOTAL POR GRUPOS</Text>
                    <View style={styles.groupsGrid}>
                        {(prods.grupos || []).map((g, idx) => (
                            <View key={idx} style={styles.groupChip}>
                                <Text style={styles.groupChipName}>{g.grupo}</Text>
                                <Text style={styles.groupChipAmount}>{formatMoney(g.total)}</Text>
                            </View>
                        ))}
                    </View>
                </View>

                <View style={{ height: 30 }} />
            </ScrollView>
        </SafeAreaView>
    );
};

// ------------------------------------------------------------------
// --- ESTILOS MODERN DARK ---
// ------------------------------------------------------------------

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0B0F19' },
    loadingContainer: { flex: 1, backgroundColor: '#0B0F19', justifyContent: 'center', alignItems: 'center' },
    loadingText: { color: '#94A3B8', marginTop: 14, fontSize: 13, fontWeight: '500' },
    contentScroll: { flex: 1 },
    scrollPadding: { paddingHorizontal: 16, paddingTop: 10 },

    // Top Navigation
    topNav: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.05)'
    },
    topNavBrand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    brandIconCircle: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#10B98118', justifyContent: 'center', alignItems: 'center' },
    brandName: { fontSize: 16, fontWeight: 'bold', color: '#F8FAFC' },
    brandShift: { fontSize: 11, color: '#94A3B8', marginTop: 1 },
    topNavActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    iconActionBtn: { width: 32, height: 32, borderRadius: 8, backgroundColor: '#1E293B', justifyContent: 'center', alignItems: 'center' },
    liveBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8, backgroundColor: '#1E293B' },
    liveDot: { width: 6, height: 6, borderRadius: 3 },
    liveBadgeText: { fontSize: 10, fontWeight: 'bold' },

    // Banner Estado del Turno
    turnoBanner: {
        borderRadius: 16,
        padding: 14,
        marginBottom: 12,
        borderWidth: 1,
    },
    bannerAbierto: {
        backgroundColor: 'rgba(16, 185, 129, 0.08)',
        borderColor: 'rgba(16, 185, 129, 0.25)',
    },
    bannerCerrado: {
        backgroundColor: 'rgba(239, 68, 68, 0.06)',
        borderColor: 'rgba(239, 68, 68, 0.25)',
    },
    bannerTopRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10,
    },
    badgeRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    statusDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    statusBadgeText: {
        fontSize: 12,
        fontWeight: '900',
        letterSpacing: 0.6,
    },
    turnoIdBadgeText: {
        fontSize: 12,
        fontWeight: 'bold',
        color: '#94A3B8',
        backgroundColor: '#0B0F19',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 6,
    },
    cajeroBadgeText: {
        fontSize: 12,
        color: '#CBD5E1',
        fontWeight: '600',
    },
    fechasRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        borderTopWidth: 1,
        borderTopColor: 'rgba(255, 255, 255, 0.05)',
        paddingTop: 8,
    },
    fechaCol: {
        flex: 1,
    },
    fechaLabel: {
        fontSize: 9,
        fontWeight: '800',
        color: '#64748B',
        letterSpacing: 0.5,
    },
    fechaVal: {
        fontSize: 11,
        color: '#CBD5E1',
        marginTop: 2,
        fontWeight: '500',
    },
    avisoCerradoBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: 'rgba(245, 158, 11, 0.12)',
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: 10,
        marginTop: 10,
        borderWidth: 1,
        borderColor: 'rgba(245, 158, 11, 0.25)',
    },
    avisoCerradoText: {
        fontSize: 11,
        color: '#F59E0B',
        flex: 1,
        lineHeight: 15,
        fontWeight: '500',
    },

    // 1. Hero Card
    heroCard: {
        borderRadius: 20,
        padding: 18,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: 'rgba(16, 185, 129, 0.25)'
    },
    heroHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    heroPreTitle: { fontSize: 11, fontWeight: '800', color: '#10B981', letterSpacing: 1 },
    orderBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.08)' },
    orderBadgeText: { fontSize: 11, color: '#CBD5E1', fontWeight: '600' },
    heroBigAmount: { fontSize: 36, fontWeight: '900', color: '#FFFFFF', marginVertical: 8, letterSpacing: -0.5 },
    heroPillsRow: { flexDirection: 'row', gap: 8, marginTop: 4 },

    // Pill Subcomponent
    pillContainer: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: 'rgba(15, 23, 42, 0.75)',
        paddingVertical: 8,
        paddingHorizontal: 10,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)'
    },
    pillIcon: { width: 28, height: 28, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
    pillValue: { fontSize: 13, fontWeight: 'bold', color: '#F8FAFC' },
    pillLabel: { fontSize: 9, color: '#94A3B8' },

    // Secciones Generales
    sectionCard: {
        backgroundColor: '#121826',
        borderRadius: 18,
        padding: 16,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.06)'
    },
    sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
    sectionHeaderTitle: { fontSize: 14, fontWeight: '700', color: '#F8FAFC', letterSpacing: 0.3 },
    sectionHeaderSub: { fontSize: 11, color: '#94A3B8', marginTop: 1 },
    subCategoryHeader: { fontSize: 10, fontWeight: '800', color: '#64748B', letterSpacing: 0.8, marginVertical: 8 },
    innerDivider: { height: 1, backgroundColor: 'rgba(255,255,255,0.06)', marginVertical: 12 },

    // Dual KPI (Caja)
    dualKpiGrid: { flexDirection: 'row', gap: 10, marginBottom: 12 },
    dualKpiBox: {
        flex: 1,
        backgroundColor: '#0B0F19',
        borderRadius: 12,
        padding: 12,
        borderWidth: 1
    },
    dualKpiLabel: { fontSize: 9, fontWeight: '800', color: '#94A3B8', letterSpacing: 0.5 },
    dualKpiValue: { fontSize: 20, fontWeight: 'bold', marginVertical: 3 },
    dualKpiSub: { fontSize: 9, color: '#64748B' },

    // Flujo de Caja
    flowRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 5 },
    flowLabel: { fontSize: 13, color: '#CBD5E1' },
    flowValue: { fontSize: 13, fontWeight: '600' },
    flowNeutral: { color: '#F8FAFC' },
    flowPositive: { color: '#10B981' },
    flowNegative: { color: '#EF4444' },

    // Declarado Cajero
    declaradoDrawer: {
        backgroundColor: '#0B0F19',
        borderRadius: 12,
        padding: 12,
        marginTop: 10,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.04)'
    },
    declaradoHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    declaradoTitle: { fontSize: 10, fontWeight: '800', color: '#94A3B8' },
    declaradoTotal: { fontSize: 13, fontWeight: 'bold', color: '#F8FAFC' },
    declaradoRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
    declaradoSub: { fontSize: 11, color: '#64748B' },

    // Canales de Servicio
    channelsContainer: { gap: 12 },
    channelItem: { gap: 4 },
    channelHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    channelTitleBox: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    colorDot: { width: 8, height: 8, borderRadius: 4 },
    channelTitle: { fontSize: 13, fontWeight: '600', color: '#F8FAFC' },
    channelTickets: { fontSize: 11, color: '#64748B' },
    channelAmount: { fontSize: 13, fontWeight: 'bold', color: '#F8FAFC' },
    trackBackground: { height: 6, backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 3, overflow: 'hidden' },
    trackFill: { height: '100%', borderRadius: 3 },
    percentageText: { fontSize: 10, color: '#94A3B8', textAlign: 'right' },

    // Métodos de Pago
    paymentMethodsGrid: { gap: 6 },
    paymentMethodItem: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#0B0F19',
        padding: 10,
        borderRadius: 10,
        gap: 10
    },
    paymentMethodIconBox: { width: 30, height: 30, borderRadius: 6, backgroundColor: '#1E293B', justifyContent: 'center', alignItems: 'center' },
    paymentMethodName: { fontSize: 12, fontWeight: '600', color: '#F8FAFC' },
    paymentMethodTickets: { fontSize: 10, color: '#64748B' },
    paymentMethodAmount: { fontSize: 13, fontWeight: 'bold', color: '#10B981' },

    // Estado vacío sutil para secciones
    emptySectionBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: '#0B0F19',
        padding: 12,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.04)'
    },
    emptySectionText: { fontSize: 11, color: '#64748B', fontWeight: '500' },

    // Categorías sin IVA
    catRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
    catLabel: { fontSize: 12, color: '#94A3B8' },
    catValue: { fontSize: 12, fontWeight: '600', color: '#F8FAFC' },

    // Auditoría
    auditGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    auditBox: {
        flex: 1,
        minWidth: '45%',
        backgroundColor: '#0B0F19',
        padding: 10,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.04)'
    },
    auditBoxLabel: { fontSize: 9, fontWeight: '800', color: '#64748B', letterSpacing: 0.5 },
    auditBoxValue: { fontSize: 14, fontWeight: 'bold', color: '#F8FAFC', marginTop: 3 },

    // Staff
    staffRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 7,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.03)'
    },
    staffAvatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#10B98120', justifyContent: 'center', alignItems: 'center', marginRight: 10 },
    staffAvatarText: { color: '#10B981', fontWeight: 'bold', fontSize: 12 },
    staffName: { fontSize: 13, fontWeight: '600', color: '#F8FAFC' },
    staffTickets: { fontSize: 10, color: '#64748B' },
    staffAmount: { fontSize: 13, fontWeight: 'bold', color: '#10B981' },

    // Productos
    productsList: { gap: 6 },
    productRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 6,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.03)'
    },
    productRankCircle: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#1E293B', justifyContent: 'center', alignItems: 'center' },
    productRankText: { fontSize: 10, fontWeight: 'bold', color: '#94A3B8' },
    productName: { fontSize: 12, fontWeight: '600', color: '#F8FAFC' },
    productCategory: { fontSize: 10, color: '#64748B' },
    productAmount: { fontSize: 13, fontWeight: 'bold', color: '#F8FAFC' },
    productUnits: { fontSize: 10, color: '#94A3B8' },

    // Grupos Chips
    groupsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    groupChip: {
        backgroundColor: '#0B0F19',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.04)',
        flexDirection: 'row',
        gap: 6
    },
    groupChipName: { fontSize: 11, color: '#94A3B8' },
    groupChipAmount: { fontSize: 11, fontWeight: 'bold', color: '#10B981' },

    // Empty State
    emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 30 },
    emptyTitle: { fontSize: 18, fontWeight: 'bold', color: '#F8FAFC', marginTop: 14 },
    emptySubtitle: { fontSize: 13, color: '#94A3B8', textAlign: 'center', marginVertical: 8 },
    linkButton: { marginTop: 12, backgroundColor: '#10B981', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10 },
    linkButtonText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 13 }
});

export default MonitorScreen;