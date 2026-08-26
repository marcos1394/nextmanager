// screens/ChangePasswordScreen.js
import React, { useState, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    SafeAreaView,
    TextInput,
    StatusBar,
    Platform,
    Animated,
    Alert,
    ActivityIndicator,
    KeyboardAvoidingView,
    ScrollView
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { changePassword } from '../services/api';

// --- Componente de Input seguro reutilizable ---
const SecureInput = ({ icon, placeholder, value, onChangeText, delay = 0 }) => {
    const [showPassword, setShowPassword] = useState(false);
    const [isFocused, setIsFocused] = useState(false);
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(20)).current;

    React.useEffect(() => {
        const timer = setTimeout(() => {
            Animated.parallel([
                Animated.timing(fadeAnim, {
                    toValue: 1,
                    duration: 500,
                    useNativeDriver: true,
                }),
                Animated.spring(slideAnim, {
                    toValue: 0,
                    tension: 50,
                    friction: 8,
                    useNativeDriver: true,
                })
            ]).start();
        }, delay);
        return () => clearTimeout(timer);
    }, []);

    return (
        <Animated.View
            style={[
                styles.inputWrapper,
                {
                    opacity: fadeAnim,
                    transform: [{ translateY: slideAnim }]
                }
            ]}
        >
            <View style={[
                styles.inputContainer,
                isFocused && styles.inputContainerFocused
            ]}>
                <View style={styles.inputIconContainer}>
                    <Feather name={icon} size={20} color={isFocused ? '#FDB813' : '#6B7280'} />
                </View>
                <TextInput
                    style={styles.textInput}
                    placeholder={placeholder}
                    placeholderTextColor="#6B7280"
                    value={value}
                    onChangeText={onChangeText}
                    secureTextEntry={!showPassword}
                    onFocus={() => setIsFocused(true)}
                    onBlur={() => setIsFocused(false)}
                    autoCapitalize="none"
                />
                <TouchableOpacity
                    onPress={() => setShowPassword(!showPassword)}
                    style={styles.eyeButton}
                >
                    <Feather
                        name={showPassword ? 'eye' : 'eye-off'}
                        size={20}
                        color="#6B7280"
                    />
                </TouchableOpacity>
            </View>
        </Animated.View>
    );
};

/**
 * ChangePasswordScreen - Pantalla para cambiar la contraseña
 * Conectada a POST /auth/password/change del backend
 */
const ChangePasswordScreen = ({ navigation }) => {
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);

    const handleChangePassword = async () => {
        // Validaciones
        if (!currentPassword || !newPassword || !confirmPassword) {
            Alert.alert('Campos requeridos', 'Por favor completa todos los campos.');
            return;
        }

        if (newPassword.length < 8) {
            Alert.alert('Contraseña débil', 'La nueva contraseña debe tener al menos 8 caracteres.');
            return;
        }

        if (newPassword !== confirmPassword) {
            Alert.alert('No coinciden', 'La nueva contraseña y su confirmación no coinciden.');
            return;
        }

        if (currentPassword === newPassword) {
            Alert.alert('Sin cambios', 'La nueva contraseña debe ser diferente a la actual.');
            return;
        }

        setLoading(true);
        try {
            await changePassword(currentPassword, newPassword);
            Alert.alert(
                '¡Contraseña actualizada!',
                'Tu contraseña ha sido cambiada exitosamente.',
                [{
                    text: 'Perfecto',
                    onPress: () => navigation.goBack()
                }]
            );
        } catch (error) {
            const errorMessage = error.message || 'No se pudo cambiar la contraseña. Verifica tu contraseña actual.';
            Alert.alert('Error', errorMessage);
        } finally {
            setLoading(false);
        }
    };

    // Indicadores de fortaleza de contraseña
    const getPasswordStrength = () => {
        if (!newPassword) return { level: 0, label: '', color: '#6B7280' };
        let strength = 0;
        if (newPassword.length >= 8) strength++;
        if (/[A-Z]/.test(newPassword)) strength++;
        if (/[0-9]/.test(newPassword)) strength++;
        if (/[^A-Za-z0-9]/.test(newPassword)) strength++;

        const levels = [
            { level: 1, label: 'Débil', color: '#EF4444' },
            { level: 2, label: 'Regular', color: '#F59E0B' },
            { level: 3, label: 'Buena', color: '#3B82F6' },
            { level: 4, label: 'Fuerte', color: '#22C55E' },
        ];
        return levels[strength - 1] || { level: 0, label: '', color: '#6B7280' };
    };

    const strength = getPasswordStrength();

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

            <LinearGradient colors={['#1e1e1e', '#121212', '#0a0a0a']} style={styles.gradient}>
                {/* Header */}
                <View style={styles.header}>
                    <TouchableOpacity
                        onPress={() => navigation.goBack()}
                        style={styles.backButton}
                    >
                        <View style={styles.backButtonInner}>
                            <Feather name="arrow-left" size={22} color="#FFFFFF" />
                        </View>
                    </TouchableOpacity>
                    <View style={styles.headerCenter}>
                        <Text style={styles.headerTitle}>Cambiar Contraseña</Text>
                        <Text style={styles.headerSubtitle}>Actualiza tu contraseña de acceso</Text>
                    </View>
                    <View style={{ width: 44 }} />
                </View>

                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                    style={{ flex: 1 }}
                >
                    <ScrollView
                        contentContainerStyle={styles.scrollContainer}
                        showsVerticalScrollIndicator={false}
                    >
                        {/* Icon header */}
                        <View style={styles.iconHeader}>
                            <LinearGradient
                                colors={['#FDB813', '#F59E0B']}
                                style={styles.iconGradient}
                            >
                                <Feather name="lock" size={32} color="#000" />
                            </LinearGradient>
                            <Text style={styles.iconHeaderText}>
                                Ingresa tu contraseña actual y define una nueva contraseña segura.
                            </Text>
                        </View>

                        {/* Form */}
                        <View style={styles.formSection}>
                            <SecureInput
                                icon="lock"
                                placeholder="Contraseña actual"
                                value={currentPassword}
                                onChangeText={setCurrentPassword}
                                delay={100}
                            />

                            <View style={styles.divider} />

                            <SecureInput
                                icon="key"
                                placeholder="Nueva contraseña"
                                value={newPassword}
                                onChangeText={setNewPassword}
                                delay={200}
                            />

                            {/* Password strength indicator */}
                            {newPassword.length > 0 && (
                                <View style={styles.strengthContainer}>
                                    <View style={styles.strengthBars}>
                                        {[1, 2, 3, 4].map((level) => (
                                            <View
                                                key={level}
                                                style={[
                                                    styles.strengthBar,
                                                    {
                                                        backgroundColor: level <= strength.level
                                                            ? strength.color
                                                            : '#2a2a2a'
                                                    }
                                                ]}
                                            />
                                        ))}
                                    </View>
                                    <Text style={[styles.strengthText, { color: strength.color }]}>
                                        {strength.label}
                                    </Text>
                                </View>
                            )}

                            <SecureInput
                                icon="check-circle"
                                placeholder="Confirmar nueva contraseña"
                                value={confirmPassword}
                                onChangeText={setConfirmPassword}
                                delay={300}
                            />

                            {/* Match indicator */}
                            {confirmPassword.length > 0 && (
                                <View style={styles.matchContainer}>
                                    <Feather
                                        name={newPassword === confirmPassword ? 'check-circle' : 'x-circle'}
                                        size={16}
                                        color={newPassword === confirmPassword ? '#22C55E' : '#EF4444'}
                                    />
                                    <Text style={[
                                        styles.matchText,
                                        { color: newPassword === confirmPassword ? '#22C55E' : '#EF4444' }
                                    ]}>
                                        {newPassword === confirmPassword
                                            ? 'Las contraseñas coinciden'
                                            : 'Las contraseñas no coinciden'
                                        }
                                    </Text>
                                </View>
                            )}
                        </View>

                        {/* Submit button */}
                        <TouchableOpacity
                            onPress={handleChangePassword}
                            disabled={loading}
                            style={styles.submitButton}
                            activeOpacity={0.8}
                        >
                            <LinearGradient
                                colors={loading ? ['#666', '#555'] : ['#FDB813', '#F59E0B']}
                                style={styles.submitGradient}
                            >
                                {loading ? (
                                    <ActivityIndicator color="#000" />
                                ) : (
                                    <>
                                        <Feather name="shield" size={20} color="#000" />
                                        <Text style={styles.submitText}>Actualizar Contraseña</Text>
                                    </>
                                )}
                            </LinearGradient>
                        </TouchableOpacity>

                        {/* Tips */}
                        <View style={styles.tipsContainer}>
                            <Text style={styles.tipsTitle}>Consejos de seguridad:</Text>
                            <View style={styles.tipRow}>
                                <Feather name="check" size={14} color="#22C55E" />
                                <Text style={styles.tipText}>Mínimo 8 caracteres</Text>
                            </View>
                            <View style={styles.tipRow}>
                                <Feather name="check" size={14} color="#22C55E" />
                                <Text style={styles.tipText}>Incluye mayúsculas y minúsculas</Text>
                            </View>
                            <View style={styles.tipRow}>
                                <Feather name="check" size={14} color="#22C55E" />
                                <Text style={styles.tipText}>Usa números y caracteres especiales</Text>
                            </View>
                        </View>
                    </ScrollView>
                </KeyboardAvoidingView>
            </LinearGradient>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#0a0a0a',
    },
    gradient: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingVertical: 16,
        paddingTop: Platform.OS === 'ios' ? 60 : (StatusBar.currentHeight || 0) + 16,
    },
    backButton: {
        width: 44,
        height: 44,
        justifyContent: 'center',
        alignItems: 'center',
    },
    backButtonInner: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    headerCenter: {
        flex: 1,
        alignItems: 'center',
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: '#FFFFFF',
        letterSpacing: 0.5,
    },
    headerSubtitle: {
        fontSize: 12,
        color: '#A9A9A9',
        marginTop: 2,
    },
    scrollContainer: {
        paddingHorizontal: 24,
        paddingBottom: 40,
    },
    iconHeader: {
        alignItems: 'center',
        marginVertical: 24,
    },
    iconGradient: {
        width: 72,
        height: 72,
        borderRadius: 36,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 16,
    },
    iconHeaderText: {
        fontSize: 15,
        color: '#9CA3AF',
        textAlign: 'center',
        lineHeight: 22,
        paddingHorizontal: 20,
    },
    formSection: {
        backgroundColor: '#1a1a1a',
        borderRadius: 16,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.08)',
        padding: 16,
        marginBottom: 24,
    },
    inputWrapper: {
        marginBottom: 8,
    },
    inputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#222',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.08)',
        paddingHorizontal: 16,
        height: 56,
    },
    inputContainerFocused: {
        borderColor: 'rgba(253, 184, 19, 0.4)',
        backgroundColor: 'rgba(253, 184, 19, 0.05)',
    },
    inputIconContainer: {
        marginRight: 12,
    },
    textInput: {
        flex: 1,
        fontSize: 16,
        color: '#FFFFFF',
    },
    eyeButton: {
        padding: 8,
    },
    divider: {
        height: 1,
        backgroundColor: 'rgba(255, 255, 255, 0.06)',
        marginVertical: 16,
        marginHorizontal: 8,
    },
    strengthContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 12,
        paddingHorizontal: 4,
    },
    strengthBars: {
        flexDirection: 'row',
        gap: 4,
        flex: 1,
        marginRight: 12,
    },
    strengthBar: {
        flex: 1,
        height: 4,
        borderRadius: 2,
    },
    strengthText: {
        fontSize: 12,
        fontWeight: '600',
    },
    matchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 4,
        paddingHorizontal: 4,
    },
    matchText: {
        fontSize: 13,
        marginLeft: 6,
    },
    submitButton: {
        borderRadius: 16,
        overflow: 'hidden',
        shadowColor: '#FDB813',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.3,
        shadowRadius: 12,
        elevation: 8,
        marginBottom: 24,
    },
    submitGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 18,
        gap: 8,
    },
    submitText: {
        fontSize: 17,
        fontWeight: '700',
        color: '#000',
    },
    tipsContainer: {
        backgroundColor: 'rgba(34, 197, 94, 0.08)',
        borderRadius: 12,
        padding: 16,
        borderWidth: 1,
        borderColor: 'rgba(34, 197, 94, 0.15)',
    },
    tipsTitle: {
        fontSize: 14,
        fontWeight: '600',
        color: '#9CA3AF',
        marginBottom: 12,
    },
    tipRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 8,
    },
    tipText: {
        fontSize: 13,
        color: '#9CA3AF',
        marginLeft: 8,
    },
});

export default ChangePasswordScreen;
