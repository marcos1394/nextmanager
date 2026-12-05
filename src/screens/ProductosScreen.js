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
    Animated
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { getDashboardProductosCategoria } from '../services/api';

const formatMoney = (val) => {
    return '$' + Number(val || 0).toLocaleString('es-MX', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    });
};

const ProductosScreen = ({ navigation }) => {
    const { user } = useAuth();
    const restaurantId = user?.restaurants?.[0]?.id;

    const [data, setData] = useState({
        resumen: { total_productos: 0, total_dinero: 0, total_categorias: 0 },
        categorias: []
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

    const loadData = useCallback(async (silent = false) => {
        if (!restaurantId) {
            setIsLoading(false);
            return;
        }

        try {
            if (!silent) setIsLoading(true);
            const res = await getDashboardProductosCategoria(restaurantId);
            if (res.data?.success && res.data?.data) {
                setData(res.data.data);
            }
        } catch (error) {
            console.error('[Productos] Error al cargar categorías:', error.message);
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    }, [restaurantId]);

    useFocusEffect(
        useCallback(() => {
            loadData();
            let interval;
            if (isLive && restaurantId) {
                interval = setInterval(() => loadData(true), 12000);
            }
            return () => {
                if (interval) clearInterval(interval);
            };
        }, [isLive, restaurantId, loadData])
    );

    const onRefresh = () => {
        setIsRefreshing(true);
        loadData(true);
    };

    const resumen = data.resumen || {};
    const categorias = data.categorias || [];

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <StatusBar barStyle="light-content" backgroundColor="#0B0F19" />

            {/* HEADER */}
            <View style={styles.header}>
                <View>
                    <Text style={styles.headerTitle}>Productos</Text>
                    <Text style={styles.headerSubtitle}>Vendidos por categoría del corte actual</Text>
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
                    <Text style={styles.loadingText}>Calculando mix por categorías...</Text>
                </View>
            ) : (
                <FlatList
                    data={categorias}
                    keyExtractor={(item) => item.idgrupo}
                    contentContainerStyle={styles.listContent}
                    refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor="#10B981" />}
                    ListHeaderComponent={
                        <>
                            {/* HERO BANNER RESUMEN */}
                            <View style={styles.heroBox}>
                                <View>
                                    <Text style={styles.heroTitle}>Productos vendidos por categoría</Text>
                                    <Text style={styles.heroSubtitle}>
                                        Agrupado con cantidad, precio, total y porcentajes.
                                    </Text>
                                </View>
                                <View style={styles.heroStatsRow}>
                                    <View style={styles.heroStatItem}>
                                        <Text style={styles.heroStatValue}>{resumen.total_productos || 0} pzas</Text>
                                        <Text style={styles.heroStatLabel}>Unidades</Text>
                                    </View>
                                    <View style={styles.heroDivider} />
                                    <View style={styles.heroStatItem}>
                                        <Text style={[styles.heroStatValue, { color: '#10B981' }]}>
                                            {formatMoney(resumen.total_dinero)}
                                        </Text>
                                        <Text style={styles.heroStatLabel}>Total Venta</Text>
                                    </View>
                                    <View style={styles.heroDivider} />
                                    <View style={styles.heroStatItem}>
                                        <Text style={[styles.heroStatValue, { color: '#38BDF8' }]}>
                                            {resumen.total_categorias || 0}
                                        </Text>
                                        <Text style={styles.heroStatLabel}>Categorías</Text>
                                    </View>
                                </View>
                            </View>
                        </>
                    }
                    ListEmptyComponent={
                        <View style={styles.emptyContainer}>
                            <MaterialCommunityIcons name="tag-off-outline" size={54} color="#334155" />
                            <Text style={styles.emptyTitle}>Sin ventas registradas en este turno.</Text>
                        </View>
                    }
                    renderItem={({ item }) => (
                        <View style={styles.categoryCard}>
                            {/* ENCABEZADO DE CATEGORÍA */}
                            <View style={styles.categoryHeaderRow}>
                                <View style={styles.categoryTitleGroup}>
                                    <View style={styles.codeBadge}>
                                        <Text style={styles.codeBadgeText}>{item.idgrupo}</Text>
                                    </View>
                                    <Text style={styles.categoryName}>{item.grupo}</Text>
                                </View>
                                <Text style={styles.categorySummaryBadge}>
                                    {item.total_piezas} pzas — {formatMoney(item.total_dinero)}
                                </Text>
                            </View>

                            {/* TABLA HORIZONTAL CON COLUMNAS EXACTAS */}
                            <ScrollView horizontal showsHorizontalScrollIndicator={true} style={styles.tableScroll}>
                                <View>
                                    {/* CABECERA */}
                                    <View style={styles.tableHead}>
                                        <Text style={[styles.th, { width: 65 }]}>CLAVE</Text>
                                        <Text style={[styles.th, { width: 170 }]}>DESCRIPCIÓN</Text>
                                        <Text style={[styles.th, { width: 55, textAlign: 'center' }]}>CANT.</Text>
                                        <Text style={[styles.th, { width: 75, textAlign: 'right' }]}>PRECIO</Text>
                                        <Text style={[styles.th, { width: 80, textAlign: 'right' }]}>TOTAL</Text>
                                        <Text style={[styles.th, { width: 80, textAlign: 'right' }]}>% GRUPO</Text>
                                        <Text style={[styles.th, { width: 95, textAlign: 'right' }]}>% TOT. PROD</Text>
                                    </View>

                                    {/* ARTÍCULOS */}
                                    {item.items.map((prod, idx) => (
                                        <View key={idx} style={[styles.tableRow, idx % 2 === 1 && styles.tableRowZebra]}>
                                            <Text style={[styles.tdCode, { width: 65 }]}>{prod.clave}</Text>
                                            <Text style={[styles.tdDesc, { width: 170 }]} numberOfLines={1}>
                                                {prod.descripcion}
                                            </Text>
                                            <Text style={[styles.td, { width: 55, textAlign: 'center' }]}>
                                                {prod.cantidad}
                                            </Text>
                                            <Text style={[styles.td, { width: 75, textAlign: 'right' }]}>
                                                {formatMoney(prod.precio)}
                                            </Text>
                                            <Text style={[styles.tdBold, { width: 80, textAlign: 'right' }]}>
                                                {formatMoney(prod.total)}
                                            </Text>
                                            <Text style={[styles.tdPct, { width: 80, textAlign: 'right' }]}>
                                                {prod.pct_grupo.toFixed(2)}%
                                            </Text>
                                            <Text style={[styles.tdPctSub, { width: 95, textAlign: 'right' }]}>
                                                {prod.pct_total_prod.toFixed(2)}%
                                            </Text>
                                        </View>
                                    ))}

                                    {/* TOTALES DEL GRUPO */}
                                    <View style={styles.tableTotalRow}>
                                        <Text style={[styles.totalLabel, { width: 235 }]}>Total {item.grupo}</Text>
                                        <Text style={[styles.totalVal, { width: 55, textAlign: 'center' }]}>
                                            {item.total_piezas}
                                        </Text>
                                        <Text style={[styles.totalVal, { width: 75, textAlign: 'right' }]}>—</Text>
                                        <Text style={[styles.totalValBold, { width: 80, textAlign: 'right' }]}>
                                            {formatMoney(item.total_dinero)}
                                        </Text>
                                        <Text style={[styles.totalValPct, { width: 80, textAlign: 'right' }]}>
                                            100.00%
                                        </Text>
                                        <Text style={[styles.totalValPct, { width: 95, textAlign: 'right' }]}>
                                            {item.pct_total_grupo.toFixed(2)}%
                                        </Text>
                                    </View>
                                </View>
                            </ScrollView>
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
    listContent: { paddingHorizontal: 16, paddingBottom: 30 },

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

    // Hero Box Resumen
    heroBox: {
        backgroundColor: '#121826',
        borderRadius: 16,
        padding: 16,
        marginVertical: 10,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.06)'
    },
    heroTitle: { fontSize: 15, fontWeight: 'bold', color: '#F8FAFC' },
    heroSubtitle: { fontSize: 11, color: '#64748B', marginTop: 2 },
    heroStatsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-around',
        backgroundColor: '#0B0F19',
        borderRadius: 12,
        paddingVertical: 12,
        marginTop: 12
    },
    heroStatItem: { alignItems: 'center' },
    heroStatValue: { fontSize: 18, fontWeight: 'bold', color: '#F8FAFC' },
    heroStatLabel: { fontSize: 10, color: '#64748B', marginTop: 2 },
    heroDivider: { width: 1, height: 26, backgroundColor: 'rgba(255,255,255,0.06)' },

    // Tarjeta por Categoría
    categoryCard: {
        backgroundColor: '#121826',
        borderRadius: 16,
        padding: 14,
        marginBottom: 14,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.06)'
    },
    categoryHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12
    },
    categoryTitleGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    codeBadge: {
        backgroundColor: '#1E293B',
        paddingHorizontal: 7,
        paddingVertical: 3,
        borderRadius: 6
    },
    codeBadgeText: { fontSize: 11, fontWeight: 'bold', color: '#38BDF8' },
    categoryName: { fontSize: 15, fontWeight: 'bold', color: '#F8FAFC' },
    categorySummaryBadge: { fontSize: 12, fontWeight: 'bold', color: '#10B981' },

    // Tabla Horizontal
    tableScroll: { marginTop: 4 },
    tableHead: {
        flexDirection: 'row',
        backgroundColor: '#0B0F19',
        paddingVertical: 8,
        paddingHorizontal: 8,
        borderRadius: 8
    },
    th: { fontSize: 10, fontWeight: '800', color: '#64748B', letterSpacing: 0.5 },
    tableRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 8,
        paddingHorizontal: 8,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.03)'
    },
    tableRowZebra: { backgroundColor: 'rgba(255,255,255,0.015)' },
    tdCode: { fontSize: 11, color: '#38BDF8', fontWeight: 'bold' },
    tdDesc: { fontSize: 12, color: '#F8FAFC', paddingRight: 8 },
    td: { fontSize: 12, color: '#CBD5E1' },
    tdBold: { fontSize: 12, fontWeight: 'bold', color: '#F8FAFC' },
    tdPct: { fontSize: 12, fontWeight: 'bold', color: '#10B981' },
    tdPctSub: { fontSize: 11, color: '#94A3B8' },

    // Fila Total
    tableTotalRow: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#0B0F19',
        paddingVertical: 8,
        paddingHorizontal: 8,
        borderRadius: 8,
        marginTop: 6
    },
    totalLabel: { fontSize: 11, fontWeight: 'bold', color: '#F8FAFC' },
    totalVal: { fontSize: 11, fontWeight: 'bold', color: '#F8FAFC' },
    totalValBold: { fontSize: 11, fontWeight: 'bold', color: '#10B981' },
    totalValPct: { fontSize: 11, fontWeight: 'bold', color: '#38BDF8' },

    emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 60 },
    emptyTitle: { fontSize: 14, color: '#64748B', marginTop: 10 }
});

export default ProductosScreen;