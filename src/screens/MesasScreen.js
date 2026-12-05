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
    Dimensions
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons, Feather, Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { getDashboardMesasTurno, getDashboardCuentaDetalle } from '../services/api';

const { height } = Dimensions.get('window');

const formatMoney = (amount) => {
    return '$' + Number(amount || 0).toLocaleString('es-MX', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    });
};

const formatDate = (dateStr) => {
    if (!dateStr) return '';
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

const MesasScreen = ({ navigation }) => {
    const { user } = useAuth();
    const restaurantId = user?.restaurants?.[0]?.id;

    const [activeTab, setActiveTab] = useState('activas'); // 'activas' | 'historial'
    const [mesasData, setMesasData] = useState({ activas: [], historial: [] });
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);

    // Modal de Detalle
    const [selectedFolio, setSelectedFolio] = useState(null);
    const [detalle, setDetalle] = useState(null);
    const [loadingDetalle, setLoadingDetalle] = useState(false);
    const [modalVisible, setModalVisible] = useState(false);

    const loadMesas = useCallback(async (silent = false) => {
        if (!restaurantId) {
            setIsLoading(false);
            return;
        }

        try {
            const res = await getDashboardMesasTurno(restaurantId);
            if (res.data?.success && res.data?.data) {
                setMesasData(res.data.data);
            }
        } catch (e) {
            console.error('[Mesas] Error cargando listado:', e.message);
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    }, [restaurantId]);

    useFocusEffect(
        useCallback(() => {
            loadMesas();
            const interval = setInterval(() => loadMesas(true), 10000);
            return () => clearInterval(interval);
        }, [loadMesas])
    );

    const onRefresh = () => {
        setIsRefreshing(true);
        loadMesas();
    };

    const handleOpenDetalle = async (folio) => {
        setSelectedFolio(folio);
        setModalVisible(true);
        setLoadingDetalle(true);

        try {
            const res = await getDashboardCuentaDetalle(restaurantId, folio);
            if (res.data?.success && res.data?.data) {
                setDetalle(res.data.data);
            }
        } catch (e) {
            console.error('[Mesas] Error cargando detalle de cuenta:', e.message);
        } finally {
            setLoadingDetalle(false);
        }
    };

    const handleCloseModal = () => {
        setModalVisible(false);
        setDetalle(null);
        setSelectedFolio(null);
    };

    const currentList = activeTab === 'activas' ? mesasData.activas : mesasData.historial;

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <StatusBar barStyle="light-content" backgroundColor="#0B0F19" />

            {/* HEADER */}
            <View style={styles.header}>
                <View>
                    <Text style={styles.headerTitle}>Mesas</Text>
                    <Text style={styles.headerSubtitle}>Estado y movimiento de mesas</Text>
                </View>

                <TouchableOpacity onPress={onRefresh} style={styles.refreshButton}>
                    <Feather name="rotate-cw" size={16} color="#10B981" />
                    <Text style={styles.refreshButtonText}>Actualizar</Text>
                </TouchableOpacity>
            </View>

            {/* SELECTOR DE TABS */}
            <View style={styles.tabsContainer}>
                <TouchableOpacity
                    style={[styles.tabButton, activeTab === 'activas' && styles.tabButtonActive]}
                    onPress={() => setActiveTab('activas')}
                >
                    <Text style={[styles.tabText, activeTab === 'activas' && styles.tabTextActive]}>
                        Activas ({mesasData.activas.length})
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={[styles.tabButton, activeTab === 'historial' && styles.tabButtonActive]}
                    onPress={() => setActiveTab('historial')}
                >
                    <Text style={[styles.tabText, activeTab === 'historial' && styles.tabTextActive]}>
                        Historial ({mesasData.historial.length})
                    </Text>
                </TouchableOpacity>
            </View>

            {/* LISTA O EMPTY STATE */}
            {isLoading && !isRefreshing ? (
                <View style={styles.centerContainer}>
                    <ActivityIndicator size="large" color="#10B981" />
                </View>
            ) : (
                <FlatList
                    data={currentList}
                    keyExtractor={(item) => item.folio}
                    contentContainerStyle={styles.listContent}
                    refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor="#10B981" />}
                    ListEmptyComponent={
                        <View style={styles.emptyContainer}>
                            <MaterialCommunityIcons name="table-chair" size={54} color="#334155" />
                            <Text style={styles.emptyTitle}>
                                {activeTab === 'activas'
                                    ? 'No hay cuentas abiertas en el turno actual.'
                                    : 'No hay cuentas cerradas en este turno.'}
                            </Text>
                        </View>
                    }
                    renderItem={({ item }) => (
                        <View style={styles.mesaCard}>
                            <View style={styles.mesaCardTop}>
                                <View style={styles.mesaCardLeft}>
                                    <View style={styles.folioBadge}>
                                        <Text style={styles.folioBadgeText}>#{item.folio}</Text>
                                    </View>
                                    <View>
                                        <Text style={styles.cardTitle}>
                                            {item.mesa === 'Mostrador' ? 'Rápido' : `Mesa ${item.mesa}`}
                                        </Text>
                                        <Text style={styles.cardDate}>{formatDate(item.fecha)}</Text>
                                    </View>
                                </View>

                                <View style={{ alignItems: 'flex-end' }}>
                                    <Text style={styles.cardTotal}>{formatMoney(item.total)}</Text>
                                    <Text style={styles.cardMeta}>{item.mesero}</Text>
                                </View>
                            </View>

                            <View style={styles.cardDivider} />

                            <TouchableOpacity
                                style={styles.verDetalleButton}
                                onPress={() => handleOpenDetalle(item.folio)}
                            >
                                <Text style={styles.verDetalleText}>Ver detalle</Text>
                                <Feather name="chevron-right" size={16} color="#10B981" />
                            </TouchableOpacity>
                        </View>
                    )}
                />
            )}

            {/* MODAL DETALLE DE CUENTA */}
            <Modal
                visible={modalVisible}
                animationType="slide"
                transparent={true}
                onRequestClose={handleCloseModal}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContainer}>
                        <View style={styles.modalHeader}>
                            <View>
                                <Text style={styles.modalTitle}>Detalle de cuenta</Text>
                                <Text style={styles.modalFolio}>#{selectedFolio}</Text>
                            </View>
                            <TouchableOpacity onPress={handleCloseModal} style={styles.closeButton}>
                                <Feather name="x" size={20} color="#94A3B8" />
                            </TouchableOpacity>
                        </View>

                        {loadingDetalle || !detalle ? (
                            <View style={styles.modalLoading}>
                                <ActivityIndicator size="large" color="#10B981" />
                                <Text style={styles.modalLoadingText}>Cargando comanda y pagos...</Text>
                            </View>
                        ) : (
                            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 30 }}>
                                {/* TOTAL HERO */}
                                <View style={styles.totalBox}>
                                    <Text style={styles.totalBoxLabel}>TOTAL</Text>
                                    <Text style={styles.totalBoxAmount}>{formatMoney(detalle.cuenta.total)}</Text>
                                </View>

                                {/* METADATA (MESA, MESERO, TIPO, FECHA) */}
                                <View style={styles.metaGrid}>
                                    <View style={styles.metaItem}>
                                        <Text style={styles.metaLabel}>MESA</Text>
                                        <Text style={styles.metaValue}>{detalle.cuenta.mesa}</Text>
                                    </View>
                                    <View style={styles.metaItem}>
                                        <Text style={styles.metaLabel}>MESERO</Text>
                                        <Text style={styles.metaValue}>{detalle.cuenta.mesero}</Text>
                                    </View>
                                    <View style={styles.metaItem}>
                                        <Text style={styles.metaLabel}>TIPO</Text>
                                        <Text style={styles.metaValue}>{detalle.cuenta.tipo_servicio}</Text>
                                    </View>
                                    <View style={styles.metaItem}>
                                        <Text style={styles.metaLabel}>FECHA</Text>
                                        <Text style={styles.metaValue}>{formatDate(detalle.cuenta.fecha)}</Text>
                                    </View>
                                </View>

                                {/* PRODUCTOS */}
                                <View style={styles.detailSection}>
                                    <View style={styles.sectionTitleRow}>
                                        <Text style={styles.sectionHeaderTitle}>
                                            PRODUCTOS ({detalle.productos.length})
                                        </Text>
                                        {detalle.totales.descuento > 0 && (
                                            <View style={styles.descuentoBadge}>
                                                <Text style={styles.descuentoBadgeText}>
                                                    🏷 DESCUENTO {formatMoney(detalle.totales.descuento)}
                                                </Text>
                                            </View>
                                        )}
                                    </View>

                                    {detalle.productos.map((prod, idx) => (
                                        <View key={idx} style={styles.prodRow}>
                                            <View style={styles.prodQtyBox}>
                                                <Text style={styles.prodQtyText}>{prod.cantidad}×</Text>
                                            </View>
                                            <View style={{ flex: 1, paddingHorizontal: 10 }}>
                                                <Text style={styles.prodName}>{prod.producto}</Text>
                                            </View>
                                            <Text style={styles.prodAmount}>{formatMoney(prod.total)}</Text>
                                        </View>
                                    ))}
                                </View>

                                {/* CANCELADOS (SI EXISTEN) */}
                                {detalle.cancelados && detalle.cancelados.length > 0 && (
                                    <View style={styles.detailSection}>
                                        <Text style={[styles.sectionHeaderTitle, { color: '#EF4444' }]}>
                                            CANCELADOS ({detalle.cancelados.length})
                                        </Text>

                                        {detalle.cancelados.map((canc, idx) => (
                                            <View key={idx} style={styles.cancRow}>
                                                <View style={styles.cancQtyBox}>
                                                    <Text style={styles.cancQtyText}>{canc.cantidad}×</Text>
                                                </View>
                                                <View style={{ flex: 1, paddingHorizontal: 10 }}>
                                                    <Text style={styles.cancName}>{canc.producto}</Text>
                                                    <Text style={styles.cancReason}>{canc.razon}</Text>
                                                </View>
                                                <Text style={styles.cancAmount}>{formatMoney(canc.total)}</Text>
                                            </View>
                                        ))}
                                    </View>
                                )}

                                {/* PAGOS */}
                                <View style={styles.detailSection}>
                                    <Text style={styles.sectionHeaderTitle}>PAGOS</Text>
                                    <View style={styles.pagosTable}>
                                        <View style={styles.tableHead}>
                                            <Text style={[styles.tableHeadCell, { flex: 2 }]}>MÉTODO</Text>
                                            <Text style={[styles.tableHeadCell, { flex: 1, textAlign: 'right' }]}>IMPORTE</Text>
                                            <Text style={[styles.tableHeadCell, { flex: 1, textAlign: 'right' }]}>PROPINA</Text>
                                        </View>
                                        {detalle.pagos.map((pago, idx) => (
                                            <View key={idx} style={styles.tableRow}>
                                                <Text style={[styles.tableCell, { flex: 2 }]}>{pago.metodo}</Text>
                                                <Text style={[styles.tableCell, { flex: 1, textAlign: 'right' }]}>
                                                    {formatMoney(pago.importe)}
                                                </Text>
                                                <Text style={[styles.tableCell, { flex: 1, textAlign: 'right' }]}>
                                                    {formatMoney(pago.propina)}
                                                </Text>
                                            </View>
                                        ))}
                                    </View>
                                </View>

                                {/* TOTALES INFERIORES */}
                                <View style={styles.totalesBox}>
                                    <View style={styles.totRow}>
                                        <Text style={styles.totLabel}>SUBTOTAL</Text>
                                        <Text style={styles.totVal}>{formatMoney(detalle.totales.subtotal)}</Text>
                                    </View>
                                    <View style={styles.totRow}>
                                        <Text style={styles.totLabel}>PROPINA</Text>
                                        <Text style={styles.totVal}>{formatMoney(detalle.totales.propina)}</Text>
                                    </View>
                                    <View style={styles.totRow}>
                                        <Text style={styles.totLabel}>PAGADO</Text>
                                        <Text style={styles.totVal}>{formatMoney(detalle.totales.pagado)}</Text>
                                    </View>
                                    <View style={[styles.totRow, { marginTop: 4 }]}>
                                        <Text style={[styles.totLabel, { color: '#10B981', fontWeight: 'bold' }]}>CAMBIO</Text>
                                        <Text style={[styles.totVal, { color: '#10B981', fontWeight: 'bold' }]}>
                                            {formatMoney(detalle.totales.cambio)}
                                        </Text>
                                    </View>
                                </View>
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
    centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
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
    refreshButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: '#1E293B',
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 8
    },
    refreshButtonText: { fontSize: 12, color: '#10B981', fontWeight: '600' },

    tabsContainer: {
        flexDirection: 'row',
        backgroundColor: '#121826',
        borderRadius: 12,
        marginHorizontal: 16,
        padding: 4,
        marginBottom: 12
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

    listContent: { paddingHorizontal: 16, paddingBottom: 20 },
    emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 60, paddingHorizontal: 30 },
    emptyTitle: { fontSize: 14, color: '#64748B', textAlign: 'center', marginTop: 12 },

    mesaCard: {
        backgroundColor: '#121826',
        borderRadius: 16,
        padding: 16,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.06)'
    },
    mesaCardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    mesaCardLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    folioBadge: {
        backgroundColor: '#1E293B',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6
    },
    folioBadgeText: { fontSize: 12, fontWeight: 'bold', color: '#38BDF8' },
    cardTitle: { fontSize: 15, fontWeight: 'bold', color: '#F8FAFC' },
    cardDate: { fontSize: 11, color: '#64748B', marginTop: 2 },
    cardTotal: { fontSize: 16, fontWeight: 'bold', color: '#10B981' },
    cardMeta: { fontSize: 11, color: '#94A3B8', marginTop: 2 },
    cardDivider: { height: 1, backgroundColor: 'rgba(255,255,255,0.04)', marginVertical: 10 },
    verDetalleButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
    verDetalleText: { fontSize: 12, color: '#10B981', fontWeight: '600' },

    // MODAL ESTILOS
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.7)',
        justifyContent: 'flex-end'
    },
    modalContainer: {
        backgroundColor: '#0F172A',
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        maxHeight: height * 0.88,
        paddingHorizontal: 20,
        paddingTop: 16
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingBottom: 14,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.06)'
    },
    modalTitle: { fontSize: 16, fontWeight: 'bold', color: '#F8FAFC' },
    modalFolio: { fontSize: 12, color: '#38BDF8', fontWeight: 'bold', marginTop: 2 },
    closeButton: { padding: 6, backgroundColor: '#1E293B', borderRadius: 16 },
    modalLoading: { paddingVertical: 60, alignItems: 'center' },
    modalLoadingText: { color: '#94A3B8', marginTop: 12, fontSize: 13 },

    totalBox: {
        backgroundColor: '#182234',
        borderRadius: 14,
        padding: 14,
        alignItems: 'center',
        marginVertical: 14,
        borderWidth: 1,
        borderColor: 'rgba(56, 189, 248, 0.2)'
    },
    totalBoxLabel: { fontSize: 10, fontWeight: 'bold', color: '#94A3B8', letterSpacing: 1 },
    totalBoxAmount: { fontSize: 30, fontWeight: 'bold', color: '#38BDF8', marginTop: 2 },

    metaGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        backgroundColor: '#121826',
        borderRadius: 12,
        padding: 10,
        marginBottom: 14
    },
    metaItem: { width: '50%', padding: 6 },
    metaLabel: { fontSize: 10, fontWeight: 'bold', color: '#64748B' },
    metaValue: { fontSize: 12, fontWeight: '600', color: '#F8FAFC', marginTop: 2 },

    detailSection: { marginBottom: 14 },
    sectionTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
    sectionHeaderTitle: { fontSize: 12, fontWeight: 'bold', color: '#CBD5E1', letterSpacing: 0.5 },
    descuentoBadge: { backgroundColor: '#F59E0B20', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
    descuentoBadgeText: { fontSize: 10, color: '#F59E0B', fontWeight: 'bold' },

    prodRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 7,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.03)'
    },
    prodQtyBox: { width: 26 },
    prodQtyText: { fontSize: 13, fontWeight: 'bold', color: '#38BDF8' },
    prodName: { fontSize: 13, color: '#F8FAFC' },
    prodAmount: { fontSize: 13, fontWeight: '600', color: '#F8FAFC' },

    cancRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 7,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.03)'
    },
    cancQtyBox: { width: 26 },
    cancQtyText: { fontSize: 13, fontWeight: 'bold', color: '#EF4444' },
    cancName: { fontSize: 13, color: '#EF4444', textDecorationLine: 'line-through' },
    cancReason: { fontSize: 10, color: '#94A3B8' },
    cancAmount: { fontSize: 13, fontWeight: '600', color: '#EF4444' },

    pagosTable: { backgroundColor: '#121826', borderRadius: 10, padding: 10 },
    tableHead: { flexDirection: 'row', paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.04)' },
    tableHeadCell: { fontSize: 10, fontWeight: 'bold', color: '#64748B' },
    tableRow: { flexDirection: 'row', paddingVertical: 6 },
    tableCell: { fontSize: 12, color: '#F8FAFC' },

    totalesBox: {
        backgroundColor: '#121826',
        borderRadius: 12,
        padding: 12,
        marginTop: 6
    },
    totRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
    totLabel: { fontSize: 12, color: '#94A3B8' },
    totVal: { fontSize: 12, fontWeight: '600', color: '#F8FAFC' }
});

export default MesasScreen;