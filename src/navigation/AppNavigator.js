import React from 'react';
import { View, ActivityIndicator } from 'react-native';
import { createStackNavigator } from '@react-navigation/stack';
import { createDrawerNavigator } from '@react-navigation/drawer';
import { NavigationContainer } from '@react-navigation/native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';

// --- PANTALLAS DE AUTH ---
import LandingPage from '../screens/LandingPage';
import LoginScreen from '../screens/LoginScreen';
import RegisterScreen from '../screens/RegisterScreen';

// --- MÓDULOS ACTIVOS DEL POS ---
import MonitorScreen from '../screens/MonitorScreen';
import MesasScreen from '../screens/MesasScreen';
import MeserosScreen from '../screens/MeserosScreen';
import TurnosScreen from '../screens/TurnosScreen';
import VentasScreen from '../screens/VentasScreen';
import ProductosScreen from '../screens/ProductosScreen';
import ReportesScreen from '../screens/ReportesScreen';
import CortesScreen from '../screens/CortesScreen';

// --- PANTALLAS DE PAGO / SUSCRIPCIÓN ---
import PlanSelectionScreen from '../screens/PlanSelection';
import PaymentGatewayScreen from '../screens/PaymentScreen';
import PaymentSuccessScreen from '../screens/PaymentSuccess';
import PaymentPendingScreen from '../screens/PaymentPending';
import PaymentFailureScreen from '../screens/PaymentFailure';

// --- PANTALLAS DE CONFIGURACIÓN ---
import SettingsScreen from '../screens/SettingsScreen';
import NotificationSettingsScreen from '../screens/NotificationSettingsScreen';
import ContactScreen from '../screens/ContactScreen';
import ChangePasswordScreen from '../screens/ChangePasswordScreen';

// --- PANTALLAS DE SOPORTE ---
import HelpCenterScreen from '../screens/HelpCenterScreen';

// --- COMPONENTES ---
import CustomDrawer from '../components/CustomDrawer';

// --- CONTEXTO ---
import { useAuth } from '../context/AuthContext';

const Stack = createStackNavigator();
const Drawer = createDrawerNavigator();

// 1. Stack para usuarios NO autenticados (Onboarding)
const AuthStack = () => {
    return (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name="Landing" component={LandingPage} />
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Register" component={RegisterScreen} />
        </Stack.Navigator>
    );
};

// 2. Stack para el flujo de Pagos
const PaymentStack = () => {
    return (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name="PlansList" component={PlanSelectionScreen} />
            <Stack.Screen name="Payment" component={PaymentGatewayScreen} />
            <Stack.Screen name="PaymentSuccess" component={PaymentSuccessScreen} />
            <Stack.Screen name="PaymentPending" component={PaymentPendingScreen} />
            <Stack.Screen name="PaymentFailure" component={PaymentFailureScreen} />
        </Stack.Navigator>
    );
};

// 3. Stack para Configuración
const SettingsStack = () => {
    return (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name="SettingsHome" component={SettingsScreen} />
            <Stack.Screen name="NotificationSettings" component={NotificationSettingsScreen} />
            <Stack.Screen name="Contact" component={ContactScreen} />
            <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} />
        </Stack.Navigator>
    );
};

// 4. Drawer Principal (Menú Lateral con los Módulos del POS)
const MainDrawer = () => {
    const { user } = useAuth();
    const hasActivePlan = user?.hasActivePlan ?? false;

    return (
        <Drawer.Navigator
            initialRouteName={hasActivePlan ? 'Monitor' : 'Plans'}
            drawerContent={(props) => <CustomDrawer {...props} />}
            screenOptions={{
                headerShown: false,
                drawerActiveBackgroundColor: 'rgba(16, 185, 129, 0.15)',
                drawerActiveTintColor: '#10B981',
                drawerInactiveTintColor: '#94A3B8',
                drawerLabelStyle: { marginLeft: -18, fontSize: 14, fontWeight: '600' },
                drawerStyle: {
                    backgroundColor: '#0B0F19',
                    width: 300,
                },
                swipeEdgeWidth: 100,
                swipeEnabled: hasActivePlan,
            }}
        >
            {/* 1. MONITOR */}
            <Drawer.Screen 
                name="Monitor" 
                component={MonitorScreen} 
                options={{
                    drawerIcon: ({ color }) => <MaterialCommunityIcons name="monitor-dashboard" size={22} color={color} />,
                    title: 'Dashboard Operativo'
                }}
            />

            {/* 2. MESAS */}
            <Drawer.Screen 
                name="Mesas" 
                component={MesasScreen} 
                options={{
                    drawerIcon: ({ color }) => <MaterialCommunityIcons name="table-chair" size={22} color={color} />,
                    title: 'Mesas y Comandas'
                }}
            />

            {/* 3. MESEROS */}
            <Drawer.Screen 
                name="Meseros" 
                component={MeserosScreen} 
                options={{
                    drawerIcon: ({ color }) => <MaterialCommunityIcons name="account-group-outline" size={22} color={color} />,
                    title: 'Meseros'
                }}
            />

            {/* 4. TURNOS */}
            <Drawer.Screen 
                name="Turnos" 
                component={TurnosScreen} 
                options={{
                    drawerIcon: ({ color }) => <MaterialCommunityIcons name="clock-time-four-outline" size={22} color={color} />,
                    title: 'Turnos'
                }}
            />

            {/* 5. VENTAS */}
            <Drawer.Screen 
                name="Ventas" 
                component={VentasScreen} 
                options={{
                    drawerIcon: ({ color }) => <MaterialCommunityIcons name="chart-box-outline" size={22} color={color} />,
                    title: 'Ventas y Órdenes'
                }}
            />

            {/* 6. PRODUCTOS */}
            <Drawer.Screen 
                name="Productos" 
                component={ProductosScreen} 
                options={{
                    drawerIcon: ({ color }) => <MaterialCommunityIcons name="silverware-fork-knife" size={22} color={color} />,
                    title: 'Productos por Categoría'
                }}
            />

            {/* 7. REPORTES */}
            <Drawer.Screen 
                name="Reportes" 
                component={ReportesScreen} 
                options={{
                    drawerIcon: ({ color }) => <MaterialCommunityIcons name="finance" size={22} color={color} />,
                    title: 'Reportes y BI'
                }}
            />

            {/* 8. CORTES */}
            <Drawer.Screen 
                name="Cortes" 
                component={CortesScreen} 
                options={{
                    drawerIcon: ({ color }) => <MaterialCommunityIcons name="calculator-variant-outline" size={22} color={color} />,
                    title: 'Cortes de Caja'
                }}
            />

            {/* MÓDULOS AUXILIARES */}
            <Drawer.Screen 
                name="Plans" 
                component={PaymentStack} 
                options={{
                    drawerIcon: ({ color }) => <MaterialCommunityIcons name="crown" size={22} color={color} />,
                    title: 'Mi Suscripción'
                }}
            />

            <Drawer.Screen 
                name="Settings" 
                component={SettingsStack} 
                options={{
                    drawerIcon: ({ color }) => <Feather name="settings" size={22} color={color} />,
                    title: 'Configuración'
                }}
            />

            <Drawer.Screen 
                name="Help" 
                component={HelpCenterScreen} 
                options={{
                    drawerIcon: ({ color }) => <Feather name="help-circle" size={22} color={color} />,
                    title: 'Centro de Ayuda'
                }}
            />
        </Drawer.Navigator>
    );
};

// 5. Navegador Raíz
const AppNavigator = () => {
    const { isAuthenticated, isLoading, user } = useAuth();

    const prefix = Linking.createURL('/');
    
    const linkingConfig = {
        prefixes: [prefix, 'nextmanager://', 'https://nextmanager.app'],
        config: {
            screens: {
                Plans: {
                    screens: {
                        PaymentSuccess: 'payment-success',
                        PaymentPending: 'payment-pending',
                        PaymentFailure: 'payment-failure'
                    }
                }
            }
        }
    };

    if (isLoading) {
        return (
            <View style={{ flex: 1, backgroundColor: '#0B0F19', justifyContent: 'center', alignItems: 'center' }}>
                <ActivityIndicator size="large" color="#10B981" />
            </View>
        );
    }

    return (
        <NavigationContainer linking={linkingConfig}>
            {isAuthenticated ? (
                <MainDrawer key={`${user?.id || 'user'}-${user?.hasActivePlan ? 'active' : 'inactive'}`} />
            ) : (
                <AuthStack />
            )}
        </NavigationContainer>
    );
};

export default AppNavigator;