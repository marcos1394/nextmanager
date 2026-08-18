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

// --- PANTALLAS PRINCIPALES ---
import MonitorScreen from '../screens/MonitorScreen';
import ReportScreen from '../screens/ReportScreen';
import LogbookScreen from '../screens/LogbookScreen';
import TasksScreen from '../screens/TasksScreen';

// --- PANTALLAS DE PAGO ---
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

// 3. Stack para Configuración (permite sub-navegación interna)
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

// 4. Drawer Principal (Menú Lateral) - TOTALMENTE EN LIMPIO Y BLINDADO
const MainDrawer = () => {
    const { user } = useAuth();
    
    // Extraemos el nombre del plan de forma segura (Login o Registro)
    const userPlanName = user?.plan?.name || user?.plan; 
    const hasActivePlan = userPlanName && userPlanName !== 'Sin Plan Activo';
    
    // Si no tiene plan activo, lo forzamos a iniciar en 'Plans' de manera estricta
    const initialRoute = hasActivePlan ? 'Monitor' : 'Plans';

    return (
       <Drawer.Navigator
            initialRouteName={initialRoute}
            drawerContent={(props) => <CustomDrawer {...props} />}
            screenOptions={{
                headerShown: false,
                drawerActiveBackgroundColor: 'rgba(253, 184, 19, 0.15)',
                drawerActiveTintColor: '#FDB813',
                drawerInactiveTintColor: '#A0A0A0',
                drawerLabelStyle: { marginLeft: -20, fontSize: 15, fontWeight: '500' },
                drawerStyle: {
                    backgroundColor: '#000',
                    width: 300,
                },
                swipeEdgeWidth: 100,
                // Si no tiene plan activo, bloqueamos el arrastre lateral por seguridad
                swipeEnabled: hasActivePlan,
            }}
        >
            <Drawer.Screen 
                name="Monitor" 
                component={MonitorScreen} 
                options={{
                    drawerIcon: ({ color }) => <MaterialCommunityIcons name="monitor-dashboard" size={22} color={color} />,
                    title: 'Dashboard Operativo'
                }}
            />

            <Drawer.Screen 
                name="Reports" 
                component={ReportScreen} 
                options={{
                    drawerIcon: ({ color }) => <Feather name="bar-chart-2" size={22} color={color} />,
                    title: 'Reportes'
                }}
            />

            <Drawer.Screen 
                name="Logbook" 
                component={LogbookScreen} 
                options={{
                    drawerIcon: ({ color }) => <Feather name="book-open" size={22} color={color} />,
                    title: 'Bitácora'
                }}
            />

            <Drawer.Screen 
                name="Tasks" 
                component={TasksScreen} 
                options={{
                    drawerIcon: ({ color }) => <Feather name="check-square" size={22} color={color} />,
                    title: 'Tareas'
                }}
            />
            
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

// 5. Navegador Raíz que decide qué mostrar
const AppNavigator = () => {
    const { isAuthenticated, isLoading } = useAuth();

    // --- CONFIGURACIÓN DE DEEP LINKING (MERCADO PAGO) ---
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
            <View style={{ flex: 1, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' }}>
                <ActivityIndicator size="large" color="#FDB813" />
            </View>
        );
    }

    return (
        <NavigationContainer linking={linkingConfig}>
            {isAuthenticated ? (
                <MainDrawer />
            ) : (
                <AuthStack />
            )}
        </NavigationContainer>
    );
};

export default AppNavigator;