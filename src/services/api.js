import axios from 'axios';
import * as SecureStore from 'expo-secure-store';

// --- URL BASE DE TU API ---
const API_URL = 'https://www.nextmanager.com.mx/api';

// 1. Crea la instancia de Axios
const api = axios.create({
    baseURL: API_URL,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Variables para manejar colas de peticiones cuando el token expira
let isRefreshingToken = false;
let refreshSubscribers = [];

const subscribeTokenRefresh = (cb) => {
    refreshSubscribers.push(cb);
};

const onRefreshed = (accessToken) => {
    refreshSubscribers.map(cb => cb(accessToken));
    refreshSubscribers = [];
};

// ------------------------------------------------------------------
// --- LOGGING DE SISTEMA (INTERCEPTORES) ---
// ------------------------------------------------------------------

// 2. Interceptor de Petición (Request)
api.interceptors.request.use(
    async (config) => {
        const token = await SecureStore.getItemAsync('accessToken');
        if (token) {
            config.headers.Authorization = token.startsWith('Bearer ') ? token : `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        console.error('[System] Error configurando petición:', error.message);
        return Promise.reject(error);
    }
);

// 3. Interceptor de Respuesta (Response)
api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config;
        const isRetryable = error.response?.status === 401 && !originalRequest._retry;

        if (!isRetryable) {
            console.error(`[API Error] ❌ ${error.config?.method?.toUpperCase()} ${error.config?.url}`);
            if (error.response) {
                console.error(`   Status: ${error.response.status} - ${error.response.data?.message || 'Sin mensaje'}`);
            } else if (error.request) {
                console.error('   No Response: El servidor no respondió.');
            } else {
                console.error('   Error:', error.message);
            }
        }

        if (isRetryable) {
            originalRequest._retry = true;

            if (isRefreshingToken) {
                return new Promise((resolve) => {
                    subscribeTokenRefresh((newToken) => {
                        originalRequest.headers['Authorization'] = newToken.startsWith('Bearer ') ? newToken : `Bearer ${newToken}`;
                        resolve(api(originalRequest));
                    });
                });
            }

            isRefreshingToken = true;

            try {
                console.log('[System] 🔄 Token expirado. Renovando sesión...');
                const refreshToken = await SecureStore.getItemAsync('refreshToken');
                if (!refreshToken) {
                    console.log('[System] ⚠️ No hay refresh token. Cerrando sesión.');
                    isRefreshingToken = false;
                    return Promise.reject(error);
                }

                const rs = await axios.post(`${API_URL}/auth/refresh-token`, { refreshToken });
                const { accessToken } = rs.data;

                await SecureStore.setItemAsync('accessToken', accessToken);
                const formattedToken = accessToken.startsWith('Bearer ') ? accessToken : `Bearer ${accessToken}`;
                api.defaults.headers.common['Authorization'] = formattedToken;
                originalRequest.headers['Authorization'] = formattedToken;

                console.log('[System] ✅ Sesión renovada. Reintentando petición original.');
                isRefreshingToken = false;
                onRefreshed(formattedToken);

                return api(originalRequest);
            } catch (refreshError) {
                console.error('[System] ❌ Falló la renovación de token. Forzando Logout.');
                await SecureStore.deleteItemAsync('accessToken');
                await SecureStore.deleteItemAsync('refreshToken');
                isRefreshingToken = false;
                return Promise.reject(refreshError);
            }
        }

        return Promise.reject(error);
    }
);

// ------------------------------------------------------------------
// --- ENDPOINTS DE LA API ---
// ------------------------------------------------------------------

// --- Auth Service ---
export const registerUser = async (registrationData) => api.post('/auth/register', registrationData);
export const loginUser = async (email, password) => api.post('/auth/login', { email, password });
export const logoutUser = async () => {
    try {
        await api.post('/auth/logout');
    } catch (error) {
        console.warn('[System] El backend no respondió al logout, limpiando localmente.');
    } finally {
        await SecureStore.deleteItemAsync('accessToken');
        await SecureStore.deleteItemAsync('refreshToken');
    }
    return { success: true };
};
export const getAccountDetails = async () => (await api.get('/auth/account-details')).data;
export const forgotPassword = async (email) => (await api.post('/auth/password/forgot', { email })).data;
export const resetPassword = async (token, newPassword) => (await api.post('/auth/password/reset', { token, newPassword })).data;
export const changePassword = async (currentPassword, newPassword) => (await api.post('/auth/password/change', { currentPassword, newPassword })).data;

// --- POS / Dashboard en Tiempo Real ---
export const getDashboardCorteCompleto = (restaurantId) => api.get(`/pos/dashboard/${restaurantId}/corte-completo`);
export const getDashboardKpis = (restaurantId) => api.get(`/pos/dashboard/${restaurantId}/kpis`);
export const getDashboardMesas = (restaurantId) => api.get(`/pos/dashboard/${restaurantId}/mesas`);
export const getDashboardCorte = (restaurantId) => api.get(`/pos/dashboard/${restaurantId}/corte`);
export const getDashboardTopProducts = (restaurantId) => api.get(`/pos/dashboard/${restaurantId}/top-productos`);
export const getDashboardFormasPago = (restaurantId) => api.get(`/pos/dashboard/${restaurantId}/formas-pago`);

// --- POS / Consultas Directas ---
export const getPosCheques = (restaurantId) => api.get(`/pos/query/${restaurantId}/cheques`);
export const getPosReports = (restaurantId, reportType = 'sales', dateRange = 'Semana') => 
    api.get(`/pos/reports/${restaurantId}`, { params: { reportType, dateRange } });

// --- Payment Service ---
export const getAvailablePlans = async () => (await api.get('/payments/plans')).data?.plans;
export const createPaymentPreference = async (paymentData) => (await api.post('/payments/create-preference', paymentData)).data;
export const getPurchaseStatus = async (purchaseId) => (await api.get(`/payments/purchase-status/${purchaseId}`)).data;
export const getSubscriptionStatus = async () => (await api.get('/payments/status')).data;
export const getPaymentHistory = async () => (await api.get('/payments/history')).data;
// --- Mesas y Detalle de Cuentas ---
export const getDashboardMesasTurno = (restaurantId) => api.get(`/pos/dashboard/${restaurantId}/mesas-turno`);
export const getDashboardCuentaDetalle = (restaurantId, folio) => api.get(`/pos/dashboard/${restaurantId}/cuenta/${folio}`);
// --- Notification & Content Service ---
export const sendContactForm = async (contactData) => (await api.post('/notifications/contact-form', contactData)).data;
export const getHelpCenterContent = async () => (await api.get('/content/help-center/content')).data;
export const searchHelpArticles = async (query) => (await api.get('/content/help-center/search', { params: { q: query } })).data;
export const createHelpArticle = async (articleData) => (await api.post('/content/help-center/articles', articleData)).data;
// --- Desempeño de Meseros en el Turno ---
export const getDashboardMeserosTurno = (restaurantId) => api.get(`/pos/dashboard/${restaurantId}/meseros-turno`);
// --- Módulo de Turnos (Turno Actual e Historial) ---
export const getDashboardTurnos = (restaurantId) => api.get(`/pos/dashboard/${restaurantId}/turnos`);
// --- Módulo de Ventas (Turno y Periodos) ---
export const getDashboardVentas = (restaurantId, params = {}) => 
    api.get(`/pos/dashboard/${restaurantId}/ventas`, { params });
// --- Productos por Categoría ---
export const getDashboardProductosCategoria = (restaurantId) => 
    api.get(`/pos/dashboard/${restaurantId}/productos-categoria`);
// --- Módulo de Reportes (Business Intelligence) ---
export const getDashboardReportes = (restaurantId, params = {}) =>
    api.get(`/pos/dashboard/${restaurantId}/reportes`, { params });
// --- Módulo de Cortes (Cierres de Caja) ---
export const getDashboardCortes = (restaurantId, params = {}) =>
    api.get(`/pos/dashboard/${restaurantId}/cortes`, { params });

export const getDashboardCorteDetalle = (restaurantId, idturno) =>
    api.get(`/pos/dashboard/${restaurantId}/cortes/${idturno}`);

export default api;