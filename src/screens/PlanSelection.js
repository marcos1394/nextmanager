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
    Alert
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import api from '../services/api'; 

const { width } = Dimensions.get('window');

// --- COMPONENTE: TARJETA DE PLAN ---
const PlanCard = ({ plan, billingCycle, onSelect, index }) => {
    const scaleAnim = useRef(new Animated.Value(0.95)).current;
    
    // CORRECCIÓN DE PRECIOS: Tu backend usa la propiedad 'price' de forma nativa.
    // Creamos fallbacks para evitar que un valor undefined colapse la interfaz.
    const basePrice = plan.price || 0;
    const price = billingCycle === 'annually' ? (basePrice * 12 * 0.85) : basePrice; // Aplicamos el 15% si es anual
    const displayMonthlyPrice = billingCycle === 'annually' ? (price / 12) : basePrice;

    // Colores dinámicos según el plan
    const getGradient = (name) => {
        const planNameLower = name?.toLowerCase() || '';
        if (planNameLower.includes('manager')) return ['#10B981', '#059669']; // Verde
        if (planNameLower.includes('factura')) return ['#6366F1', '#4F46E5']; // Azul/Indigo
        if (planNameLower.includes('completo') || planNameLower.includes('premium')) return ['#FDB813', '#F59E0B']; // Gold
        return ['#222222', '#111111']; // Default
    };

    const gradientColors = getGradient(plan.name);
    const isHighlighted = plan.name?.toLowerCase().includes('completo') || plan.name?.toLowerCase().includes('premium');

    useEffect(() => {
        Animated.spring(scaleAnim, {
            toValue: 1,
            tension: 50,
            friction: 7,
            useNativeDriver: true,
            delay: index * 100
        }).start();
    }, []);

    const handlePress = () => {
        if (Platform.OS !== 'web') Haptics.selectionAsync();
        onSelect(plan, price);
    };

    // CORRECCIÓN Y BLINDAJE DE FEATURES: Nos aseguramos de que siempre sea un array iterable
    let parsedFeatures = [];
    if (plan.features) {
        try {
            parsedFeatures = typeof plan.features === 'string' ? JSON.parse(plan.features) : plan.features;
        } catch (e) {
            console.log("Error parseando features:", e);
            parsedFeatures = [];
        }
    }
    
    // Aseguramos que sea un array final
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
                            <Text style={styles.planTagline}>{plan.tagline || 'Ideal para iniciar'}</Text>
                        </View>
                        {isHighlighted && (
                            <View style={styles.popularBadge}>
                                <Feather name="star" size={12} color="#000" />
                                <Text style={styles.popularText}>POPULAR</Text>
                            </View>
                        )}
                    </View>

                    {/* Precio */}
                    <View style={styles.priceContainer}>
                        <Text style={styles.currency}>$</Text>
                        <Text style={styles.price}>{Number(displayMonthlyPrice).toFixed(0)}</Text>
                        <Text style={styles.period}>/mes</Text>
                    </View>
                    
                    {billingCycle === 'annually' && (
                        <View style={styles.billingInfoContainer}>
                            <Text style={styles.billingInfoText}>
                                Facturado ${Number(price).toLocaleString(undefined, {maximumFractionDigits: 0})} al año
                            </Text>
                            <View style={styles.savingBadge}>
                                <Text style={styles.savingText}>Ahorra 15%</Text>
                            </View>
                        </View>
                    )}

                    {/* Lista de Features */}
                    <View style={styles.featuresContainer}>
                        {/* Timbres */}
                        <View style={styles.featureRow}>
                            <MaterialCommunityIcons name="ticket-confirmation" size={20} color="rgba(255,255,255,0.9)" />
                            <Text style={styles.featureText}>
                                {plan.timbres_allocated || plan.timbres ? `${plan.timbres_allocated || plan.timbres} Timbres incluidos` : 'Acceso completo al sistema'}
                            </Text>
                        </View>

                        {/* Features dinámicos validados */}
                        {parsedFeatures.map((feature, i) => (
                            <View key={i} style={styles.featureRow}>
                                <Feather name="check" size={18} color="rgba(255,255,255,0.9)" />
                                <Text style={styles.featureText}>
                                    {typeof feature === 'string' ? feature : (feature.text || JSON.stringify(feature))}
                                </Text>
                            </View>
                        ))}
                    </View>

                    {/* Botón CTA */}
                    <View style={styles.ctaButton}>
                        <Text style={[styles.ctaText, { color: gradientColors[1] }]}>
                            Seleccionar Plan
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
    const [loading, setLoading] = useState(true);
    const [billingCycle, setBillingCycle] = useState('monthly'); 
    const [error, setError] = useState(null);

    useEffect(() => {
        fetchPlans();
    }, []);

    const fetchPlans = async () => {
        try {
            setLoading(true);
            setError(null);
            
            const response = await api.get('/payments/plans');
            
            // Validamos la estructura del response que expone el microservicio
            if (response.data) {
                const plansArray = Array.isArray(response.data) ? response.data : (response.data.plans || []);
                const sortedPlans = plansArray.sort((a, b) => (a.price || 0) - (b.price || 0));
                setPlans(sortedPlans);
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
                    Potencia tu restaurante con las herramientas adecuadas.
                </Text>
            </View>

            {/* Selector de Ciclo (Mensual/Anual) */}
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
                            <Text style={styles.toggleBadgeText}>-15%</Text>
                        </View>
                    </TouchableOpacity>
                </View>
            </View>

            {/* Lista de Planes */}
            {error || plans.length === 0 ? (
                <View style={styles.errorContainer}>
                    <Feather name="wifi-off" size={48} color="#666" />
                    <Text style={styles.errorText}>{error || 'No hay planes configurados en este momento.'}</Text>
                    <TouchableOpacity style={styles.retryButton} onPress={fetchPlans}>
                        <Text style={styles.retryText}>Reintentar</Text>
                    </TouchableOpacity>
                </View>
            ) : (
                <ScrollView 
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                >
                    {plans.map((plan, index) => (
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
                        <Text style={styles.footerText}>Pagos seguros procesados por MercadoPago</Text>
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
        paddingBottom: 20,
    },
    backButton: {
        marginBottom: 16,
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(255,255,255,0.1)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    headerTitle: {
        fontSize: 32,
        fontWeight: 'bold',
        color: '#FFF',
        marginBottom: 8,
    },
    headerSubtitle: {
        fontSize: 16,
        color: '#A0A0A0',
        lineHeight: 24,
    },
    toggleContainer: {
        alignItems: 'center',
        marginBottom: 24,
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
        paddingVertical: 10,
        paddingHorizontal: 32,
        borderRadius: 26,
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
        marginLeft: 8,
    },
    toggleBadgeText: {
        color: '#000',
        fontSize: 10,
        fontWeight: 'bold',
    },
    scrollContent: {
        paddingHorizontal: 24,
        paddingBottom: 40,
        width: '100%',
        alignItems: 'center',
    },
    cardContainer: {
        width: '100%',
        marginBottom: 24,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.5,
        shadowRadius: 15,
        elevation: 10,
    },
    cardTouchable: {
        borderRadius: 24,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
    },
    highlightedBorder: {
        borderColor: '#FDB813',
        borderWidth: 2,
    },
    cardGradient: {
        padding: 24,
        minHeight: 200,
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 20,
    },
    planName: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#FFF',
        marginBottom: 4,
    },
    planTagline: {
        fontSize: 14,
        color: 'rgba(255,255,255,0.8)',
    },
    popularBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FDB813',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 12,
        gap: 4,
    },
    popularText: {
        fontSize: 10,
        fontWeight: 'bold',
        color: '#000',
    },
    priceContainer: {
        flexDirection: 'row',
        alignItems: 'baseline',
        marginBottom: 8,
    },
    currency: {
        fontSize: 20,
        fontWeight: '600',
        color: '#FFF',
        marginRight: 4,
    },
    price: {
        fontSize: 48,
        fontWeight: 'bold',
        color: '#FFF',
        letterSpacing: -1,
    },
    period: {
        fontSize: 16,
        color: 'rgba(255,255,255,0.7)',
        marginLeft: 4,
    },
    billingInfoContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 20,
        gap: 10,
    },
    billingInfoText: {
        color: 'rgba(255,255,255,0.7)',
        fontSize: 13,
    },
    savingBadge: {
        backgroundColor: 'rgba(255,255,255,0.2)',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
    },
    savingText: {
        color: '#FFF',
        fontSize: 11,
        fontWeight: 'bold',
    },
    featuresContainer: {
        borderTopWidth: 1,
        borderTopColor: 'rgba(255,255,255,0.2)',
        paddingTop: 20,
        marginBottom: 20,
        gap: 12,
    },
    featureRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    featureText: {
        color: '#FFF',
        fontSize: 15,
        flex: 1,
    },
    ctaButton: {
        backgroundColor: '#FFF',
        paddingVertical: 14,
        borderRadius: 12,
        alignItems: 'center',
    },
    ctaText: {
        fontSize: 16,
        fontWeight: 'bold',
    },
    footerNote: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginTop: 20,
        opacity: 0.6,
    },
    footerText: {
        color: '#FFF',
        fontSize: 12,
    },
    errorContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 40,
    },
    errorText: {
        color: '#888',
        fontSize: 16,
        textAlign: 'center',
        marginTop: 16,
        marginBottom: 24,
    },
    retryButton: {
        backgroundColor: '#333',
        paddingHorizontal: 24,
        paddingVertical: 12,
        borderRadius: 8,
    },
    retryText: {
        color: '#FFF',
        fontWeight: 'bold',
    },
});

export default PlanSelectionScreen;