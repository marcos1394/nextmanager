import 'react-native-gesture-handler'; // 1. IMPORTANTE: Primera línea siempre
import React from 'react';
import { StatusBar, Alert } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
// 2. IMPORTANTE: Necesitamos importar este componente contenedor
import { GestureHandlerRootView } from 'react-native-gesture-handler'; 

// --- IMPORTACIÓN DEL GUARDIÁN DE ERRORES ---
import { ErrorBoundary } from './src/components/ErrorBoundary';

// --- IMPORTACIONES DE CONTEXTO ---
import { AuthProvider } from './src/context/AuthContext';

// --- IMPORTACIÓN DE NAVEGACIÓN PRINCIPAL ---
import AppNavigator from './src/navigation/AppNavigator';

// --- MANEJADOR GLOBAL PARA ERRORES NATIVOS DESATENDIDOS ---
// Esto atrapará promesas rotas o errores fuera del ciclo de renderizado de React
if (!__DEV__) { 
    global.ErrorUtils.setGlobalHandler((error, isFatal) => {
        console.log('[Global Native Error]:', error);
        
        Alert.alert(
            "Error Crítico Detectado",
            `La aplicación experimentó un fallo interno:\n\n${error.message}\n\nPor favor, toma una captura de pantalla de esto y compártela.`,
            [{ text: "Entendido" }]
        );
    });
}

export default function App() {
  return (
    // 3. IMPORTANTE: Envolvemos TODA la app en GestureHandlerRootView con flex: 1
    // Sin esto, el Menú Lateral (Drawer) provoca pantalla blanca o no responde en Android.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        {/* 4. IMPORTANTE: Envolvemos la lógica de la app con el ErrorBoundary */}
        <ErrorBoundary>
          <AuthProvider>
            
            {/* Configuración global de la barra de estado (Estilo Dark Mode) */}
            <StatusBar barStyle="light-content" backgroundColor="#000" />

            {/* El Navegador Principal */}
            <AppNavigator />

          </AuthProvider>
        </ErrorBoundary>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}