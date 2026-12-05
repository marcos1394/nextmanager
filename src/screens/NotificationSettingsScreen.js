// screens/NotificationSettingsScreen.js
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { 
    View, 
    Text, 
    TouchableOpacity, 
    StyleSheet, 
    SafeAreaView, 
    ScrollView, 
    Switch, 
    StatusBar, 
    Platform,
    Animated,
    ActivityIndicator,
    Alert
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import api from '../services/api';

const NotificationToggle = ({ 
    label, 
    description, 
    value, 
    onValueChange, 
    icon, 
    accentColor = '#FDB813',
    disabled = false
}) => {
    const scaleAnim = useRef(new Animated.Value(1)).current;

    const handlePress = () => {
        if (disabled) return;
        
        try {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        } catch (e) {
            // Silenciar en simulador o dispositivos sin soporte
        }
        
        Animated.sequence([
            Animated.timing(scaleAnim, { toValue: 0.98, duration: 100, useNativeDriver: true }),
            Animated.timing(scaleAnim, { toValue: 1, duration: 100, useNativeDriver: true }),
        ]).start();

        onValueChange();
    };

    return (
        <Animated.View style={[styles.toggleRow, { transform: [{ scale: scaleAnim }] }]}>
            <TouchableOpacity 
                activeOpacity={0.7}
                onPress={handlePress}
                style={styles.toggleContent}
                disabled={disabled}
            >
                <View style={styles.toggleLeft}>
                    <View style={[styles.iconContainer, { backgroundColor: `${accentColor}15` }]}>
                        <Feather name={icon} size={20} color={accentColor} />
                    </View>
                    <View style={styles.toggleTextContainer}>
                        <Text style={[styles.toggleLabel, disabled && styles.disabledText]}>
                            {label}
                        </Text>
                        <Text style={[styles.toggleDescription, disabled && styles.disabledText]}>
                            {description}
                        </Text>
                    </View>
                </View>
                <Switch
                    value={value}
                    onValueChange={handlePress}
                    trackColor={{ 
                        false: '#2a2a2a', 
                        true: `${accentColor}40` 
                    }}
                    thumbColor={value ? accentColor : '#666'}
                    ios_backgroundColor="#2a2a2a"
                    disabled={disabled}
                    style={styles.switch}
                />
            </TouchableOpacity>
        </Animated.View>
    );
};

const SectionHeader = ({ title, subtitle }) => (
    <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {subtitle && <Text style={styles.sectionSubtitle}>{subtitle}</Text>}
    </View>
);

const NotificationCard = ({ children, style }) => (
    <View style={[styles.notificationCard, style]}>
        <LinearGradient
            colors={['#1e1e1e', '#1a1a1a']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.cardGradient}
        >
            {children}
        </LinearGradient>
    </View>
);

const NotificationSettingsScreen = () => {
    const navigation = useNavigation();
    const [settings, setSettings] = useState({
        all: true,
        cancelaciones: true,
        aperturaCajon: true,
        cierreTurno: true,
        descuentosAltos: true,
        metaVenta: false,
        seguridad: true
    });
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);
    const contentAnim = useRef(new Animated.Value(0)).current;

    // Registrar token y cargar preferencias
    useEffect(() => {
        const initPushAndSettings = async () => {
            try {
                setIsLoading(true);

                // 1. Pedir permisos push si no se tienen
                const { status: existingStatus } = await Notifications.getPermissionsAsync();
                let finalStatus = existingStatus;
                if (existingStatus !== 'granted') {
                    const { status } = await Notifications.requestPermissionsAsync();
                    finalStatus = status;
                }

                // 2. Si hay permisos, registrar token en el backend
                if (finalStatus === 'granted') {
                    const tokenData = await Notifications.getExpoPushTokenAsync();
                    await api.post('/auth/notifications/register-token', { pushToken: tokenData.data });
                }

                // 3. Cargar settings guardados
                const response = await api.get('/auth/notifications/settings');
                if (response.data?.success && response.data?.settings) {
                    setSettings(prev => ({
                        ...prev,
                        ...response.data.settings,
                        seguridad: true
                    }));
                }
            } catch (err) {
                console.log('[Notifications] Info:', err.message);
                // No bloquear la pantalla si falla la red en dev
            } finally {
                setIsLoading(false);
                Animated.timing(contentAnim, { toValue: 1, duration: 400, useNativeDriver: true }).start();
            }
        };

        initPushAndSettings();
    }, []);

    const handleToggle = useCallback(async (key) => {
        const getNextState = (prevState) => {
            const next = { ...prevState };
            if (key === 'all') {
                const newVal = !prevState.all;
                Object.keys(next).forEach(k => { next[k] = newVal; });
            } else {
                next[key] = !next[key];
            }
            next.seguridad = true;
            
            const operationalKeys = ['cancelaciones', 'aperturaCajon', 'cierreTurno', 'descuentosAltos', 'metaVenta'];
            next.all = operationalKeys.every(k => next[k]);
            return next;
        };

        const updated = getNextState(settings);
        setSettings(updated);

        try {
            const { all, seguridad, ...toSave } = updated;
            await api.put('/auth/notifications/settings', toSave);
        } catch (err) {
            console.error('Error guardando preferencias:', err);
            Alert.alert('Aviso', 'No se pudieron sincronizar las preferencias con el servidor.');
        }
    }, [settings]);

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
            
            <LinearGradient colors={['#1e1e1e', '#121212', '#0a0a0a']} style={styles.gradient}>
                <BlurView intensity={20} style={styles.headerBlur}>
                    <View style={styles.header}>
                        <TouchableOpacity 
                            onPress={() => navigation.goBack()} 
                            style={styles.backButton}
                            activeOpacity={0.7}
                        >
                            <View style={styles.backButtonInner}>
                                <Feather name="arrow-left" size={22} color="#FFFFFF" />
                            </View>
                        </TouchableOpacity>
                        <View style={styles.headerCenter}>
                            <Text style={styles.headerTitle}>Notificaciones</Text>
                            <Text style={styles.headerSubtitle}>Alertas operativas y antifraude</Text>
                        </View>
                        <View style={styles.headerRight} />
                    </View>
                </BlurView>

                {isLoading ? (
                    <ActivityIndicator size="large" color="#FDB813" style={{ flex: 1 }} />
                ) : (
                    <ScrollView 
                        contentContainerStyle={styles.scrollContainer}
                        showsVerticalScrollIndicator={false}
                    >
                        <SectionHeader 
                            title="Control Maestro"
                            subtitle="Silencia o activa todas las notificaciones push"
                        />
                        
                        <NotificationCard style={styles.masterCard}>
                            <NotificationToggle
                                icon="bell"
                                label="Todas las Alertas"
                                description="Recibir avisos de actividad en el restaurante"
                                value={settings.all}
                                onValueChange={() => handleToggle('all')}
                                accentColor="#FDB813"
                            />
                        </NotificationCard>

                        <SectionHeader 
                            title="Auditoría y Antifraude"
                            subtitle="Eventos críticos detectados en SoftRestaurant"
                        />
                        
                        <NotificationCard>
                            <NotificationToggle
                                icon="alert-triangle"
                                label="Cancelaciones de Platillos"
                                description="Avisar cuando se borre un producto comandado"
                                value={settings.cancelaciones}
                                onValueChange={() => handleToggle('cancelaciones')}
                                accentColor="#EF4444"
                                disabled={!settings.all}
                            />
                            <View style={styles.divider} />
                            <NotificationToggle
                                icon="unlock"
                                label="Apertura de Cajón sin Venta"
                                description="Registros de apertura manual en caja"
                                value={settings.aperturaCajon}
                                onValueChange={() => handleToggle('aperturaCajon')}
                                accentColor="#F97316"
                                disabled={!settings.all}
                            />
                            <View style={styles.divider} />
                            <NotificationToggle
                                icon="percent"
                                label="Descuentos Elevados"
                                description="Cuentas con descuentos superiores al 15%"
                                value={settings.descuentosAltos}
                                onValueChange={() => handleToggle('descuentosAltos')}
                                accentColor="#EAB308"
                                disabled={!settings.all}
                            />
                        </NotificationCard>

                        <SectionHeader 
                            title="Cierre y Desempeño"
                            subtitle="Cortes de caja y balance financiero"
                        />
                        
                        <NotificationCard>
                            <NotificationToggle
                                icon="check-circle"
                                label="Cierres de Turno (Corte Z)"
                                description="Resumen de venta total y balance al cerrar caja"
                                value={settings.cierreTurno}
                                onValueChange={() => handleToggle('cierreTurno')}
                                accentColor="#22C55E"
                                disabled={!settings.all}
                            />
                            <View style={styles.divider} />
                            <NotificationToggle
                                icon="trending-up"
                                label="Meta de Venta Diaria"
                                description="Notificar al alcanzar el objetivo del día"
                                value={settings.metaVenta}
                                onValueChange={() => handleToggle('metaVenta')}
                                accentColor="#3B82F6"
                                disabled={!settings.all}
                            />
                        </NotificationCard>

                        <View style={styles.infoCard}>
                            <Feather name="shield" size={16} color="#888" />
                            <Text style={styles.infoText}>
                                Las alertas críticas de seguridad y desconexión del agente local siempre permanecen activas.
                            </Text>
                        </View>
                    </ScrollView>
                )}
            </LinearGradient>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0a0a0a' },
    gradient: { flex: 1 },
    headerBlur: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 1000,
        paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingVertical: 16,
        paddingTop: Platform.OS === 'ios' ? 60 : 16,
    },
    backButton: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
    backButtonInner: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    headerCenter: { flex: 1, alignItems: 'center' },
    headerTitle: { fontSize: 18, fontWeight: '700', color: '#FFFFFF', letterSpacing: 0.5 },
    headerSubtitle: { fontSize: 12, color: '#A9A9A9', marginTop: 2 },
    headerRight: { width: 44 },
    scrollContainer: {
        paddingTop: Platform.OS === 'ios' ? 120 : 100,
        paddingHorizontal: 20,
        paddingBottom: 40,
    },
    sectionHeader: { marginTop: 28, marginBottom: 12 },
    sectionTitle: { fontSize: 18, fontWeight: '700', color: '#FFFFFF', marginBottom: 2 },
    sectionSubtitle: { fontSize: 13, color: '#A9A9A9', lineHeight: 18 },
    notificationCard: {
        borderRadius: 16,
        marginBottom: 16,
        overflow: 'hidden',
        elevation: 4,
    },
    cardGradient: {
        flex: 1,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.08)',
        borderRadius: 16,
    },
    masterCard: {
        borderWidth: 1,
        borderColor: 'rgba(253, 184, 19, 0.3)',
    },
    toggleRow: { overflow: 'hidden' },
    toggleContent: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 16,
        minHeight: 70,
    },
    toggleLeft: { flex: 1, flexDirection: 'row', alignItems: 'center' },
    iconContainer: {
        width: 40,
        height: 40,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 14,
    },
    toggleTextContainer: { flex: 1 },
    toggleLabel: { fontSize: 15, fontWeight: '600', color: '#FFFFFF', marginBottom: 2 },
    toggleDescription: { fontSize: 12, color: '#A9A9A9', lineHeight: 16 },
    disabledText: { opacity: 0.4 },
    switch: { marginLeft: 12 },
    divider: {
        height: 1,
        backgroundColor: 'rgba(255, 255, 255, 0.06)',
        marginLeft: 68,
    },
    infoCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255, 255, 255, 0.04)',
        borderRadius: 12,
        padding: 14,
        marginTop: 12,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.08)',
    },
    infoText: { fontSize: 12, color: '#888', marginLeft: 10, flex: 1, lineHeight: 16 },
});

export default NotificationSettingsScreen;