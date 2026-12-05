// src/hooks/usePosStream.js
import { useEffect } from 'react';
import * as SecureStore from 'expo-secure-store';

export const usePosStream = (restaurantId, onDataChanged) => {
    useEffect(() => {
        if (!restaurantId) return;

        let isMounted = true;
        let eventSource = null;

        const connect = async () => {
            try {
                const streamUrl = `https://www.nextmanager.com.mx/api/pos/dashboard/${restaurantId}/stream`;
                
                // En React Native / Expo, EventSource nativo o fetch streaming
                const response = await fetch(streamUrl);
                const reader = response.body.getReader();
                const decoder = new TextDecoder();

                while (isMounted) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    
                    const chunk = decoder.decode(value);
                    const lines = chunk.split('\n');

                    for (const line of lines) {
                        if (line.startsWith('data: ')) {
                            const jsonStr = line.replace('data: ', '').trim();
                            if (jsonStr) {
                                const parsed = JSON.parse(jsonStr);
                                if (parsed.event === 'pos:change') {
                                    console.log('[Stream] Cambio detectado en SoftRestaurant. Actualizando...');
                                    onDataChanged?.();
                                }
                            }
                        }
                    }
                }
            } catch (err) {
                // Reintento automático en caso de pérdida de señal
                if (isMounted) {
                    setTimeout(connect, 5000);
                }
            }
        };

        connect();

        return () => {
            isMounted = false;
        };
    }, [restaurantId, onDataChanged]);
};