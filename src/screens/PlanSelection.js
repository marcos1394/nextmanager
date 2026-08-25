import React, { useState, useEffect, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    Dimensions,
    Animated,
    SafeAreaView,
    StatusBar,
    ActivityIndicator,
    Alert,
    Platform
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import api from '../services/api'; 

const { width } = Dimensions.get('window');

// --- COMPONENTE: TARJETA DE PLAN ---
const PlanCard = ({ plan, billingCycle, onSelect, index }) => {
    const scaleAnim = useRef(new Animated.Value(0.95)).current;
    
    // Cálculo de Precios Robusto
    const basePrice = Number(plan.price_monthly || plan.price || 0);
    const price = billingCycle === 'annually' 
        ? (plan.price_annually ? Number(plan.price_annually) : Math.round(basePrice * 12 * 0.83)) 
        : basePrice;
    const displayMonthlyPrice = billingCycle === 'annually' ? Math.round(price / 12) : basePrice;

    // Colores dinámicos según el plan
    const getGradient = (name) => {
        const planNameLower = name?.toLowerCase() || '';
        if (planNameLower.includes('paquete') || planNameLower.includes('nextech') || planNameLower.includes('combo')) {
            return ['#D97706', '#92400E']; // Gold / Amber
        }
        if (planNameLower.includes('manager')) {
            return ['#059669', '#065F46']; // Emerald Green
        }
        if (planNameLower.includes('factura')) {
            return ['#4F46E5', '#3730A3']; // Indigo
        }
        return ['#27272A', '#18181B']; // Default Dark
    };

    const gradientColors = getGradient(plan.name);
    const isHighlighted = plan.isHighlighted || plan.name?.toLowerCase().includes('pro') || plan.name?.toLowerCase().includes('paquete');

    useEffect(() => {
        Animated.spring(scaleAnim, {
            toValue: 1,
            tension: 50,
            friction: 7,
            useNativeDriver: true,
            delay: index * 80
        }).start();
    }, []);

    const handlePress = () => {
        if (Platform.OS !== 'web') Haptics.selectionAsync();
        onSelect(plan, price);
    };

    // Parser de Features robusto
    let parsedFeatures = [];
    if (plan.features) {
        try {
            parsedFeatures = typeof plan.features === 'string' ? JSON.parse(plan.features) : plan.features;
        } catch (e) {
            console.log("Error parseando features:", e);
            parsedFeatures = [];
        }
    }
    if (!Array.isArray(parsedFeatures)) {
        parsedFeatures = [];
    }

    return (
        <Animated.View style={[styles.cardContainer, { transform: [{ scale: scaleAnim }] }]}>
            <TouchableOpacity 
                activeOpacity={0.9} 
                onPress={handlePress}
                style={[styles.cardTouchable, isHighlighted && styles.highlightedBorder]}
            >
                <LinearGradient
                    colors={gradientColors}
                    style={styles.cardGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                >
                    {/* Header: Nombre y Badge */}
                    <View style={styles.cardHeader}>
                        <View style={{ flex: 1, paddingRight: 8 }}>
                            <Text style={styles.planName}>{plan.name || 'Plan Sencillo'}</Text>
                            <Text style={styles.planTagline}>{plan.tagline || 'Ideal para tu negocio'}</Text>
                        </View>
                        {isHighlighted && (
                            <View style={styles.popularBadge}>
                                <Feather name="star" size={12} color="#000" />
                                <Text style={styles.popularText}>
                                    {plan.name?.toLowerCase().includes('paquete') ? 'COMBO' : 'RECOMENDADO'}
                                </Text>
                            </View>
                        )}
                    </View>

                    {/* Precio */}
                    <View style={styles.priceContainer}>
                        <Text style={styles.currency}>$</Text>
                        <Text style={styles.price}>{Number(displayMonthlyPrice).toLocaleString('es-MX', { maximumFractionDigits: 0 })}</Text>
                        <Text style={styles.period}>/mes</Text>
                    </View>
                    
                    {billingCycle === 'annually' ? (
                        <View style={styles.billingInfoContainer}>
                            <Text style={styles.billingInfoText}>
                                Facturado ${Number(price).toLocaleString('es-MX', { maximumFractionDigits: 0 })} al año
                            </Text>
                            <View style={styles.savingBadge}>
                                <Text style={styles.savingText}>Ahorra 17%</Text>
                            </View>
                        </View>
                    ) : (
                        <View style={styles.billingInfoContainer}>
                            <Text style={styles.billingInfoText}>
                                Facturación mensual recurrente
                            </Text>
                        </View>
                    )}

                    {/* Descripción Corta */}
                    {plan.description ? (
                        <Text style={styles.planDescription} numberOfLines={2}>
                            {plan.description}
                        </Text>
                    ) : null}

                    {/* Lista de Features */}
                    <View style={styles.featuresContainer}>
                        {/* Features dinámicos validados */}
                        {parsedFeatures.map((feature, i) => {
                            const featureText = typeof feature === 'string' ? feature : (feature.text || '');
                            const featureIcon = typeof feature === 'object' && feature.icon ? feature.icon : 'check';
                            
                            return (
                                <View key={i} style={styles.featureRow}>
                                    <Feather name={featureIcon === 'ticket' ? 'check' : (featureIcon === 'infinity' ? 'zap' : 'check')} size={16} color="#FFF" />
                                    <Text style={styles.featureText}>{featureText}</Text>
                                </View>
                            );
                        })}
                    </View>

                    {/* Botón CTA */}
                    <View style={styles.ctaButton}>
                        <Text style={[styles.ctaText, { color: gradientColors[0] }]}>
                            {plan.name?.toLowerCase().includes('paquete') ? 'Contratar Paquete Pro' : 'Seleccionar Plan'}
                        </Text>
                    </View>

                </LinearGradient>
            </TouchableOpacity>
        </Animated.View>
    );
};

// --- PANTALLA PRINCIPAL ---
const PlanSelectionScreen = ({ navigation }) => {
    const [plans, setPlans] = useState([]);
    const [filteredPlans, setFilteredPlans] = useState([]);
    const [selectedCategory, setSelectedCategory] = useState('all'); // 'all', 'nextfactura', 'nextmanager', 'combo'
    const [loading, setLoading] = useState(true);
    const [billingCycle, setBillingCycle] = useState('monthly'); 
    const [error, setError] = useState(null);

    useEffect(() => {
        fetchPlans();
    }, []);

    useEffect(() => {
        if (selectedCategory === 'all') {
            setFilteredPlans(plans);
        } else {
            setFilteredPlans(plans.filter(p => {
                const cat = p.category?.toLowerCase() || '';
                const name = p.name?.toLowerCase() || '';
                if (selectedCategory === 'nextfactura') return cat === 'nextfactura' || name.includes('factura');
                if (selectedCategory === 'nextmanager') return cat === 'nextmanager' || (name.includes('manager') && !name.includes('nextech'));
                if (selectedCategory === 'combo') return cat === 'combo' || name.includes('paquete') || name.includes('nextech');
                return true;
            }));
        }
    }, [selectedCategory, plans]);

    const fetchPlans = async () => {
        try {
            setLoading(true);
            setError(null);
            
            const response = await api.get('/payments/plans');
            
            if (response.data) {
                const plansArray = Array.isArray(response.data) ? response.data : (response.data.plans || []);
                setPlans(plansArray);
                setFilteredPlans(plansArray);
            } else {
                throw new Error('Formato de respuesta inválido');
            }
        } catch (err) {
            console.error('[PlansScreen] Error:', err);
            setError('No pudimos cargar los planes disponibles. Revisa tu conexión.');
        } finally {
            setLoading(false);
        }
    };

    const handleSelectPlan = (plan, calculatedPrice) => {
        const selectedData = {
            planId: plan.id,
            name: plan.name,
            price: calculatedPrice,
            period: billingCycle, 
            features: plan.features,
            timbres: plan.timbres_allocated || plan.timbres || 0
        };

        navigation.navigate('Payment', { selectedPlan: selectedData });
    };

    if (loading) {
        return (
            <View style={styles.loadingContainer}>
                <StatusBar barStyle="light-content" backgroundColor="#000" />
                <ActivityIndicator size="large" color="#FDB813" />
                <Text style={styles.loadingText}>Cargando planes...</Text>
            </View>
        );
    }

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor="#000" />
            <LinearGradient colors={['#000000', '#121212']} style={styles.background} />

            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
                    <Feather name="arrow-left" size={24} color="#FFF" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Elige tu Plan</Text>
                <Text style={styles.headerSubtitle}>
                    Potencia tu restaurante con facturación y control operativo en tiempo real.
                </Text>
            </View>

            {/* Selector de Ciclo (Mensual / Anual -17%) */}
            <View style={styles.toggleContainer}>
                <View style={styles.toggleWrapper}>
                    <TouchableOpacity 
                        style={[styles.toggleOption, billingCycle === 'monthly' && styles.toggleActive]}
                        onPress={() => { if(Platform.OS !== 'web') Haptics.selectionAsync(); setBillingCycle('monthly'); }}
                    >
                        <Text style={[styles.toggleText, billingCycle === 'monthly' && styles.toggleTextActive]}>Mensual</Text>
                    </TouchableOpacity>
                    
                    <TouchableOpacity 
                        style={[styles.toggleOption, billingCycle === 'annually' && styles.toggleActive]}
                        onPress={() => { if(Platform.OS !== 'web') Haptics.selectionAsync(); setBillingCycle('annually'); }}
                    >
                        <Text style={[styles.toggleText, billingCycle === 'annually' && styles.toggleTextActive]}>Anual</Text>
                        <View style={styles.toggleBadge}>
                            <Text style={styles.toggleBadgeText}>-17%</Text>
                        </View>
                    </TouchableOpacity>
                </View>
            </View>

            {/* Filtros de Categoría */}
            <View style={styles.categoryFilterContainer}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryScroll}>
                    <TouchableOpacity 
                        style={[styles.categoryChip, selectedCategory === 'all' && styles.categoryChipActive]}
                        onPress={() => setSelectedCategory('all')}
                    >
                        <Text style={[styles.categoryChipText, selectedCategory === 'all' && styles.categoryChipTextActive]}>Todos</Text>
                    </TouchableOpacity>

                    <TouchableOpacity 
                        style={[styles.categoryChip, selectedCategory === 'nextfactura' && styles.categoryChipActiveFactura]}
                        onPress={() => setSelectedCategory('nextfactura')}
                    >
                        <Text style={[styles.categoryChipText, selectedCategory === 'nextfactura' && styles.categoryChipTextActive]}>NextFactura</Text>
                    </TouchableOpacity>

                    <TouchableOpacity 
                        style={[styles.categoryChip, selectedCategory === 'nextmanager' && styles.categoryChipActiveManager]}
                        onPress={() => setSelectedCategory('nextmanager')}
                    >
                        <Text style={[styles.categoryChipText, selectedCategory === 'nextmanager' && styles.categoryChipTextActive]}>NextManager</Text>
                    </TouchableOpacity>

                    <TouchableOpacity 
                        style={[styles.categoryChip, selectedCategory === 'combo' && styles.categoryChipActiveCombo]}
                        onPress={() => setSelectedCategory('combo')}
                    >
                        <Text style={[styles.categoryChipText, selectedCategory === 'combo' && styles.categoryChipTextActive]}>Paquete Pro</Text>
                    </TouchableOpacity>
                </ScrollView>
            </View>

            {/* Lista de Planes */}
            {error || filteredPlans.length === 0 ? (
                <View style={styles.errorContainer}>
                    <Feather name="wifi-off" size={48} color="#666" />
                    <Text style={styles.errorText}>{error || 'No hay planes disponibles en esta categoría.'}</Text>
                    <TouchableOpacity style={styles.retryButton} onPress={fetchPlans}>
                        <Text style={styles.retryText}>Reintentar</Text>
                    </TouchableOpacity>
                </View>
            ) : (
                <ScrollView 
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                >
                    {filteredPlans.map((plan, index) => (
                        <PlanCard 
                            key={plan.id || index} 
                            plan={plan} 
                            billingCycle={billingCycle} 
                            onSelect={handleSelectPlan}
                            index={index}
                        />
                    ))}
                    
                    <View style={styles.footerNote}>
                        <Feather name="lock" size={14} color="#666" />
                        <Text style={styles.footerText}>Pagos seguros encriptados procesados por MercadoPago</Text>
                    </View>
                </ScrollView>
            )}
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000',
    },
    background: {
        ...StyleSheet.absoluteFillObject,
    },
    loadingContainer: {
        flex: 1,
        backgroundColor: '#000',
        justifyContent: 'center',
        alignItems: 'center',
    },
    loadingText: {
        color: '#888',
        marginTop: 10,
    },
    header: {
        paddingHorizontal: 24,
        paddingTop: 10,
        paddingBottom: 16,
    },
    backButton: {
        marginBottom: 12,
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(255,255,255,0.1)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    headerTitle: {
        fontSize: 28,
        fontWeight: 'bold',
        color: '#FFF',
        marginBottom: 4,
    },
    headerSubtitle: {
        fontSize: 14,
        color: '#A0A0A0',
        lineHeight: 20,
    },
    toggleContainer: {
        alignItems: 'center',
        marginBottom: 16,
    },
    toggleWrapper: {
        flexDirection: 'row',
        backgroundColor: '#1A1A1A',
        borderRadius: 30,
        padding: 4,
        borderWidth: 1,
        borderColor: '#333',
    },
    toggleOption: {
        paddingVertical: 8,
        paddingHorizontal: 28,
        borderRadius: 24,
        flexDirection: 'row',
        alignItems: 'center',
    },
    toggleActive: {
        backgroundColor: '#333',
    },
    toggleText: {
        color: '#888',
        fontWeight: '600',
        fontSize: 14,
    },
    toggleTextActive: {
        color: '#FFF',
    },
    toggleBadge: {
        backgroundColor: '#10B981',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 8,
        marginLeft: 6,
    },
    toggleBadgeText: {
        color: '#000',
        fontSize: 10,
        fontWeight: 'bold',
    },
    categoryFilterContainer: {
        marginBottom: 16,
    },
    categoryScroll: {
        paddingHorizontal: 24,
        gap: 8,
    },
    categoryChip: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
        backgroundColor: 'rgba(255,255,255,0.08)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
    },
    categoryChipActive: {
        backgroundColor: '#333',
        borderColor: '#FFF',
    },
    categoryChipActiveFactura: {
        backgroundColor: '#4F46E5',
        borderColor: '#6366F1',
    },
    categoryChipActiveManager: {
        backgroundColor: '#059669',
        borderColor: '#10B981',
    },
    categoryChipActiveCombo: {
        backgroundColor: '#D97706',
        borderColor: '#F59E0B',
    },
    categoryChipText: {
        color: '#888',
        fontSize: 13,
        fontWeight: '600',
    },
    categoryChipTextActive: {
        color: '#FFF',
    },
    scrollContent: {
        paddingHorizontal: 24,
        paddingBottom: 40,
        width: '100%',
        alignItems: 'center',
    },
    cardContainer: {
        width: '100%',
        marginBottom: 20,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.4,
        shadowRadius: 12,
        elevation: 8,
    },
    cardTouchable: {
        borderRadius: 20,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
    },
    highlightedBorder: {
        borderColor: '#FDB813',
        borderWidth: 1.5,
    },
    cardGradient: {
        padding: 20,
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 14,
    },
    planName: {
        fontSize: 22,
        fontWeight: 'bold',
        color: '#FFF',
        marginBottom: 2,
    },
    planTagline: {
        fontSize: 13,
        color: 'rgba(255,255,255,0.85)',
    },
    popularBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FDB813',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 10,
        gap: 4,
    },
    popularText: {
        fontSize: 9,
        fontWeight: 'bold',
        color: '#000',
        letterSpacing: 0.5,
    },
    priceContainer: {
        flexDirection: 'row',
        alignItems: 'baseline',
        marginBottom: 4,
    },
    currency: {
        fontSize: 20,
        fontWeight: '600',
        color: '#FFF',
        marginRight: 4,
    },
    price: {
        fontSize: 42,
        fontWeight: 'bold',
        color: '#FFF',
        letterSpacing: -1,
    },
    period: {
        fontSize: 15,
        color: 'rgba(255,255,255,0.7)',
        marginLeft: 4,
    },
    billingInfoContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
        gap: 8,
    },
    billingInfoText: {
        color: 'rgba(255,255,255,0.75)',
        fontSize: 12,
    },
    savingBadge: {
        backgroundColor: 'rgba(255,255,255,0.25)',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
    },
    savingText: {
        color: '#FFF',
        fontSize: 10,
        fontWeight: 'bold',
    },
    planDescription: {
        color: 'rgba(255,255,255,0.85)',
        fontSize: 13,
        lineHeight: 18,
        marginBottom: 14,
    },
    featuresContainer: {
        borderTopWidth: 1,
        borderTopColor: 'rgba(255,255,255,0.15)',
        paddingTop: 14,
        marginBottom: 18,
        gap: 10,
    },
    featureRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    featureText: {
        color: '#FFF',
        fontSize: 14,
        flex: 1,
    },
    ctaButton: {
        backgroundColor: '#FFF',
        paddingVertical: 13,
        borderRadius: 12,
        alignItems: 'center',
    },
    ctaText: {
        fontSize: 15,
        fontWeight: 'bold',
    },
    footerNote: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginTop: 10,
        opacity: 0.6,
    },
    footerText: {
        color: '#FFF',
        fontSize: 11,
    },
    errorContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 40,
    },
    errorText: {
        color: '#888',
        fontSize: 15,
        textAlign: 'center',
        marginTop: 16,
        marginBottom: 20,
    },
    retryButton: {
        backgroundColor: '#333',
        paddingHorizontal: 20,
        paddingVertical: 10,
        borderRadius: 8,
    },
    retryText: {
        color: '#FFF',
        fontWeight: 'bold',
    },
});

export default PlanSelectionScreen;