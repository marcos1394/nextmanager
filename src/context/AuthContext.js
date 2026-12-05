import React, { createContext, useState, useEffect, useCallback, useContext } from 'react';
import * as SecureStore from 'expo-secure-store';
import { loginUser, getAccountDetails, logoutUser, registerUser } from '../services/api';
import api from '../services/api';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [isLoading, setIsLoading] = useState(true);

    /**
     * Función interna para manejar el éxito de la autenticación.
     * Guarda tokens y actualiza el encabezado por defecto de axios.
     */
    const handleAuthSuccess = async (data) => {
        const { accessToken, refreshToken } = data;
        
        if (!accessToken || !refreshToken) {
            throw new Error("Respuesta de autenticación inválida.");
        }

        // Guardamos tokens en SecureStore
        await SecureStore.setItemAsync('accessToken', accessToken);
        await SecureStore.setItemAsync('refreshToken', refreshToken);
        
        // Actualizamos la instancia de API
        api.defaults.headers.common['Authorization'] = accessToken;
    };

    /**
     * Verifica si ya existe una sesión válida al iniciar la app.
     * Consulta /auth/account-details para obtener los datos completos y aplanados.
     */
    const verifySession = useCallback(async () => {
        try {
            const accessToken = await SecureStore.getItemAsync('accessToken');
            if (!accessToken) {
                return null; // No hay sesión
            }
            
            api.defaults.headers.common['Authorization'] = accessToken;

            const response = await getAccountDetails(); 
            
            if (response.success && response.data) {
                // Aplanamos la estructura para que la app lea 'id', 'hasActivePlan', 'plan' y 'restaurants' de forma directa
                const fullUserData = {
                    id: response.data.profile?.id,
                    name: response.data.profile?.name,
                    email: response.data.profile?.email,
                    avatarUrl: response.data.profile?.avatarUrl,
                    memberSince: response.data.profile?.memberSince,
                    plan: response.data.plan,
                    planName: response.data.plan?.name || null,
                    hasActivePlan: !!(response.data.plan?.name && response.data.plan?.name !== 'Sin Plan Activo'),
                    billing: response.data.billing,
                    restaurants: response.data.restaurants || []
                };

                // Sincronizar el caché fresco
                await SecureStore.setItemAsync('userData', JSON.stringify(fullUserData));
                setUser(fullUserData);
                return fullUserData; 
            } else {
                setUser(null);
                return null;
            }
        } catch (error) {
            console.error("Falló la verificación de la sesión:", error.message);
            // Si es un error de red (no es un 401 fatal), intentar usar el caché
            if (error?.message !== 'Error al obtener los detalles de la cuenta.' && !error?.statusCode) {
                try {
                    const cachedUser = await SecureStore.getItemAsync('userData');
                    if (cachedUser) {
                        const parsedUser = JSON.parse(cachedUser);
                        setUser(parsedUser);
                        console.log('[AuthContext] Usando caché local temporal por falla de red.');
                        return parsedUser;
                    }
                } catch (cacheError) {
                    console.log('Error leyendo caché:', cacheError);
                }
            }
            // Si falla y no hay caché, limpiamos el usuario
            setUser(null);
            return null;
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        setIsLoading(true);
        verifySession();
    }, [verifySession]);

    /**
     * Maneja el inicio de sesión.
     * Carga el perfil completo en un único paso antes de actualizar el estado del usuario.
     */
    const login = async (email, password) => {
        try {
            setIsLoading(true);
            // 1. Llamada a la API de login
            const response = await loginUser(email, password); 
            
            // 2. Guardado de tokens
            await handleAuthSuccess(response.data);
            
            // 3. Obtención de datos completos (/account-details) para establecer setUser una sola vez
            const userData = await verifySession();

            if (!userData) {
                throw new Error('Error al verificar el perfil del usuario.');
            }

            return userData;

        } catch (error) {
            await logout(); 
            throw error;
        } finally {
            setIsLoading(false);
        }
    };

    /**
     * Maneja el registro de usuario.
     */
    const register = async (registrationData) => {
        try {
            const response = await registerUser(registrationData);
            await handleAuthSuccess(response.data);
            return response.data;
        } catch (error) {
            throw error;
        }
    };

    /**
     * Cierra la sesión activa.
     */
    const logout = async () => {
        try {
            await logoutUser(); 
        } catch (error) {
            console.error("Error notificando al backend sobre el logout:", error);
        }
        
        await SecureStore.deleteItemAsync('accessToken');
        await SecureStore.deleteItemAsync('refreshToken');
        await SecureStore.deleteItemAsync('userData');
        delete api.defaults.headers.common['Authorization'];
        setUser(null);
    };

    const value = {
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        register,
        logout,
        verifySession
    };

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth debe ser usado dentro de un AuthProvider');
    }
    return context;
};