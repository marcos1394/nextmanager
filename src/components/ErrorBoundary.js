import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Clipboard, Alert } from 'react-native';
import { Feather } from '@expo/vector-icons';

export class ErrorBoundary extends React.Component {
    state = { hasError: false, error: null, errorInfo: null };

    static getDerivedStateFromError(error) {
        return { hasError: true, error };
    }

    componentDidCatch(error, errorInfo) {
        this.setState({ errorInfo });
        // LOG CRÍTICO: Aquí es donde imprimes en tu consola de desarrollo local si estás conectado
        console.error('[CRASH DETECTADO]:', error.toString(), errorInfo.componentStack);
    }

    copyToClipboard = () => {
        const fullError = `Error: ${this.state.error?.toString()}\n\nStack: ${this.state.errorInfo?.componentStack}`;
        Clipboard.setString(fullError);
        Alert.alert('Copiado', 'El reporte de error se ha copiado al portapapeles. Mándaselo al desarrollador.');
    };

    render() {
        if (this.state.hasError) {
            return (
                <View style={styles.container}>
                    <Feather name="alert-triangle" size={50} color="#EF4444" style={{ marginBottom: 16 }} />
                    <Text style={styles.title}>¡Ups! Algo salió mal en la App</Text>
                    <Text style={styles.subtitle}>
                        La interfaz colapsó debido a un error de código interno. Puedes ver el detalle abajo:
                    </Text>
                    
                    <ScrollView style={styles.debugBox}>
                        <Text style={styles.errorText}>{this.state.error?.toString()}</Text>
                        <Text style={styles.stackText}>{this.state.errorInfo?.componentStack}</Text>
                    </ScrollView>

                    <TouchableOpacity style={styles.button} onPress={this.copyToClipboard}>
                        <Feather name="copy" size={16} color="#000" style={{ marginRight: 8 }} />
                        <Text style={styles.buttonText}>Copiar Reporte de Error</Text>
                    </TouchableOpacity>

                    <TouchableOpacity 
                        style={[styles.button, { backgroundColor: '#222', marginTop: 10 }]} 
                        onPress={() => this.setState({ hasError: false })}
                    >
                        <Text style={[styles.buttonText, { color: '#FFF' }]}>Reintentar Cargar</Text>
                    </TouchableOpacity>
                </View>
            );
        }

        return this.props.children;
    }
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#000', padding: 24, justifyContent: 'center', alignItems: 'center' },
    title: { fontSize: 22, fontWeight: 'bold', color: '#FFF', marginBottom: 8, textAlign: 'center' },
    subtitle: { fontSize: 14, color: '#A0A0A0', textAlign: 'center', marginBottom: 20, lineHeight: 20 },
    debugBox: { width: '100%', maxHeight: 250, backgroundColor: '#1A1A1A', borderRadius: 12, padding: 16, marginBottom: 20, borderWidth: 1, borderColor: '#333' },
    errorText: { color: '#EF4444', fontWeight: 'bold', fontSize: 14, marginBottom: 10 },
    stackText: { color: '#888', fontSize: 11, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' },
    button: { flexDirection: 'row', backgroundColor: '#FDB813', paddingVertical: 14, paddingHorizontal: 24, borderRadius: 12, width: '100%', justifyContent: 'center', alignItems: 'center' },
    buttonText: { color: '#000', fontWeight: 'bold', fontSize: 15 }
});