# 📱 NextManager — Documentación de Funcionalidades

> **Versión:** 1.0.0  
> **Plataforma:** React Native (Expo)  
> **Stack:** React Navigation, Axios, Expo SecureStore, Gifted Charts  

---

## 📑 Tabla de Contenidos

1. [Arquitectura General](#arquitectura-general)
2. [Flujo de Autenticación](#flujo-de-autenticación)
3. [Dashboard Operativo (MonitorScreen)](#dashboard-operativo-monitorscreen)
4. [Reportes de Inteligencia de Negocios (ReportScreen)](#reportes-de-inteligencia-de-negocios-reportscreen)
5. [Bitácora Gerencial (LogbookScreen)](#bitácora-gerencial-logbookscreen)
6. [Gestor de Tareas (TasksScreen)](#gestor-de-tareas-tasksscreen)
7. [Suscripciones y Pagos](#suscripciones-y-pagos)
8. [Configuración (SettingsScreen)](#configuración-settingsscreen)
9. [Notificaciones (NotificationSettingsScreen)](#notificaciones-notificationsettingsscreen)
10. [Centro de Ayuda (HelpCenterScreen)](#centro-de-ayuda-helpcenterscreen)
11. [Contacto y Soporte (ContactScreen)](#contacto-y-soporte-contactscreen)
12. [Navegación y Estructura de Pantallas](#navegación-y-estructura-de-pantallas)
13. [Endpoints de API](#endpoints-de-api)

---

## Arquitectura General

```
App.js
 └─ AuthProvider (AuthContext)
     └─ AppNavigator
         ├─ AuthStack (sin sesión)
         │   ├─ LandingPage (onboarding)
         │   ├─ LoginScreen
         │   ├─ RegisterScreen
         │   └─ ForgotPasswordScreen
         ├─ PaymentStack
         │   ├─ PlanSelection
         │   └─ PaymentScreen (MercadoPago)
         └─ MainDrawer (con sesión)
             ├─ MonitorScreen (Dashboard)
             ├─ ReportScreen (Reportes)
             ├─ LogbookScreen (Bitácora)
             ├─ TasksScreen (Tareas)
             ├─ SettingsScreen
             ├─ NotificationSettingsScreen
             ├─ HelpCenterScreen
             └─ ContactScreen
```

### Gestión de Estado
- **AuthContext:** Maneja sesión, tokens JWT (access + refresh), datos del usuario y sus restaurantes.
- **SecureStore:** Almacena tokens de forma segura en el dispositivo.
- **Interceptores Axios:** Adjuntan automáticamente el token a cada petición y manejan refresh de tokens expirados.

---

## Flujo de Autenticación

### Landing Page (Onboarding)
- Carrusel horizontal de 3 slides con animaciones parallax.
- Mensajes de propuesta de valor: control financiero, decisiones basadas en datos, alertas de inventario.
- Botón principal: "Crear Cuenta Gratis" → navega a `Register`.
- Link secundario: "¿Ya tienes cuenta? Inicia Sesión" → navega a `Login`.
- **Redirección automática:** Si el usuario ya está autenticado, redirige directamente a `Monitor`.

### Login
| Funcionalidad | Detalle |
|---|---|
| Email + Contraseña | Validación de formato de email y contraseña mínima 6 caracteres |
| Autenticación Biométrica | Face ID / Touch ID vía `expo-local-authentication` |
| Recuperación de contraseña | Envío de correo con código de recuperación |
| Login social | Google y Apple Sign-In |
| Remember me | Persistencia de sesión con tokens en SecureStore |

### Registro
- Campos: nombre, email, contraseña, confirmación de contraseña.
- Validaciones en tiempo real.
- Tras registro exitoso → Login automático → Redirección al dashboard.

### Recuperación de Contraseña
- Ingreso de email → envío de código de verificación → nueva contraseña.

---

## Dashboard Operativo (MonitorScreen)

El dashboard es la pantalla principal de la app y proporciona una vista en tiempo real del rendimiento del restaurante.

### Métricas Principales (KPIs)

| Métrica | Descripción | Fuente |
|---|---|---|
| **Venta Total del Día** | Suma de todas las transacciones del día actual | `GET /pos/monitor/:restaurantId` |
| **Número de Transacciones** | Total de tickets/órdenes procesados | Campo `totalTransactions` |
| **Ticket Promedio** | Venta total ÷ número de transacciones | Calculado en frontend |
| **Crecimiento** | Comparación porcentual vs. día anterior | Campo `growth` |

### Ranking de Meseros
- Lista ordenada del mesero con mayor venta al de menor venta.
- Datos mostrados por mesero:
  - Nombre del mesero
  - Monto total vendido
  - Número de órdenes atendidas
  - Porcentaje de propinas (si aplica)

### Top Productos
- Lista de los productos más vendidos del día.
- Datos por producto:
  - Nombre del producto
  - Cantidad vendida
  - Ingresos generados

### Métodos de Pago
- Distribución visual (gráfico de barras/dona) de:
  - Efectivo
  - Tarjeta de crédito/débito
  - Transferencia
  - Otros métodos

### Características Técnicas
- **Polling automático:** Los datos se actualizan cada **15 segundos**.
- **Pull-to-refresh:** El usuario puede forzar la recarga con gesto de arrastrar hacia abajo.
- **Estado vacío:** Si no hay restaurante configurado, muestra una pantalla invitando a activar un plan.
- **Animaciones:** Entrada escalonada de cards con spring animations.

---

## Reportes de Inteligencia de Negocios (ReportScreen)

Panel avanzado de reportes con gráficos interactivos y filtros por rango de fechas.

### Tipos de Reporte

| Tipo | Descripción | Gráfico |
|---|---|---|
| **Ventas** | Análisis de ventas diarias/semanales/mensuales | Barras + Líneas |
| **Productos** | Rendimiento de productos individuales | Barras horizontales |
| **Clientes** | Análisis del comportamiento de clientes | Barras agrupadas |
| **General** | Resumen ejecutivo con KPIs consolidados | Mixto |

### Filtros Disponibles

| Filtro | Opciones |
|---|---|
| **Rango de Fechas** | Hoy, Esta Semana, Este Mes, Últimos 3 Meses, Personalizado |
| **Tipo de Reporte** | Ventas, Productos, Clientes, Analítica General |

### KPIs de Crecimiento
- Indicadores de cambio porcentual (↑/↓) respecto al período anterior.
- Código de colores: verde (crecimiento), rojo (decrecimiento), gris (sin cambio).

### Gráficos Interactivos
- **Barras:** Ventas por período, top productos.
- **Líneas:** Tendencias de ventas en el tiempo.
- **Tooltips:** Al tocar una barra/punto, se muestra el valor exacto.
- Librería: `react-native-gifted-charts`.

### Endpoint
```
GET /pos/reports/:restaurantId?reportType=ventas&dateRange=week
```

---

## Bitácora Gerencial (LogbookScreen)

Sistema de registro de eventos operativos e incidencias del día a día del restaurante.

### Funcionalidades

| Función | Detalle |
|---|---|
| **Listado de entradas** | Feed cronológico de eventos con autor, hora y categoría |
| **Filtrado por categorías** | Chips horizontales: Todos, Cliente, Inventario, Mantenimiento, Operaciones |
| **Prioridades** | Alta (rojo), Media (amarillo), Baja (verde) |
| **Estado de resolución** | Resuelto ✅ / Pendiente ⏳ |
| **Crear entrada** | Modal con formulario: descripción, categoría, prioridad |

### Campos de una Entrada
- **Autor:** Nombre del usuario que registró el evento
- **Fecha/Hora:** Timestamp del registro
- **Categoría:** Cliente, Inventario, Mantenimiento, Operaciones
- **Prioridad:** Alta, Media, Baja
- **Descripción:** Texto libre del evento
- **Estado:** Resuelto / Pendiente

### Endpoint
```
GET /pos/query/:restaurantId/bitacora
```

---

## Gestor de Tareas (TasksScreen)

Sistema de gestión de tareas para el equipo operativo del restaurante.

### Funcionalidades

| Función | Detalle |
|---|---|
| **Listado de tareas** | Cards con checkbox, texto y asignado |
| **Tabs de filtrado** | Pendientes / Completadas |
| **Toggle de estado** | Marcar/desmarcar como completada |
| **Prioridad visual** | Indicador de color: Alta (rojo), Media (amarillo), Baja (verde) |
| **FAB de creación** | Botón flotante para agregar nueva tarea |

### Campos de una Tarea
- **Descripción:** Texto de la tarea
- **Asignado a:** Nombre del empleado responsable
- **Estado:** Pendiente / Completada
- **Prioridad:** Alta, Media, Baja

> **Nota:** Actualmente utiliza datos mock. La integración con API para persistencia está pendiente.

---

## Suscripciones y Pagos

### Selección de Plan (PlanSelection)

| Funcionalidad | Detalle |
|---|---|
| **Carga dinámica** | Los planes se cargan desde `GET /payments/plans` |
| **Toggle Mensual/Anual** | Selector con badge de ahorro (ej. "-15%") |
| **Tarjetas de planes** | Cards con gradientes de color diferenciados |
| **Cálculo de ahorro** | Se muestra el % de ahorro al elegir pago anual |
| **Features por plan** | Lista de características incluidas + timbres de facturación |

#### Planes Disponibles (según gradientes de color)
- **NextManager** (verde): Gestión operativa
- **NextFactura** (indigo): Facturación electrónica
- **Completo** (dorado/destacado): Todo incluido

### Pasarela de Pago (PaymentScreen)

| Funcionalidad | Detalle |
|---|---|
| **Resumen del plan** | Card con nombre, ciclo de facturación y features |
| **Desglose financiero** | Subtotal, IVA (16%), Total |
| **Seguridad** | Badge SSL + texto de encriptación |
| **Procesador** | Mercado Pago (abre en navegador externo) |
| **Feedback háptico** | Vibración en iOS al procesar pago |

#### Flujo de Pago
1. Usuario selecciona plan → navega a `PaymentScreen`
2. Se muestra resumen con desglose de precios
3. Al presionar "Pagar con Mercado Pago" → se crea preferencia de pago via `POST /payments/create-preference`
4. Se abre el `init_point` de Mercado Pago en el navegador
5. El usuario completa el pago en Mercado Pago

---

## Configuración (SettingsScreen)

Hub central de configuración del usuario con diseño glassmorphism.

### Secciones

| Sección | Opciones |
|---|---|
| **Perfil** | Avatar con badge de verificación, nombre, email, plan activo, botón de compartir |
| **Cuenta** | Cambiar contraseña, Autenticación biométrica (toggle), Mi suscripción |
| **Aplicación** | Notificaciones, Modo oscuro (toggle) |
| **Soporte** | Centro de ayuda, Contactar soporte, Acerca de (v1.0.0) |
| **Zona peligrosa** | Cerrar sesión (con confirmación) |

### Acciones rápidas
- Exportar datos
- Importar datos
- Sincronizar
- Respaldo

---

## Notificaciones (NotificationSettingsScreen)

Panel de configuración granular de notificaciones push.

### Categorías de Notificación

| Categoría | Tipo | Toggleable |
|---|---|---|
| **Todas las Notificaciones** | Control maestro | ✅ |
| **Alertas de Ventas** | Cambios importantes en ventas | ✅ |
| **Resumen Semanal** | Reporte de rendimiento cada lunes | ✅ |
| **Recordatorios** | Tareas pendientes y fechas importantes | ✅ |
| **Promociones y Novedades** | Nuevas funciones y ofertas | ✅ |
| **Alertas de Seguridad** | Notificaciones de cuenta | ❌ (siempre activas) |

### Persistencia
- Las preferencias se guardan en el backend via `PUT /auth/notifications/settings`.
- Se cargan al iniciar desde `GET /auth/notifications/settings`.
- El toggle maestro activa/desactiva todas las individuales.

---

## Centro de Ayuda (HelpCenterScreen)

Portal de autoservicio con artículos, guías y tutoriales.

### Funcionalidades

| Función | Detalle |
|---|---|
| **Buscador** | Búsqueda con debounce (500ms), mínimo 3 caracteres |
| **Acciones rápidas** | Scroll horizontal: Chat en vivo, Video Tutoriales, etc. |
| **Categorías** | Grid visual con iconos, descripciones y conteo de artículos |
| **Artículos populares** | Lista con tiempo de lectura y vistas |
| **CTA de soporte** | Tarjeta "¿No encontraste lo que buscas?" → navega a Contacto |

### Endpoints
```
GET   /auth/help-center/content       → Contenido inicial (categorías, artículos, acciones)
GET   /auth/help-center/search?q=...  → Búsqueda de artículos
```

---

## Contacto y Soporte (ContactScreen)

Centro de soporte directo con formulario y canales de comunicación.

### Formulario de Contacto
- **Campos:** Asunto, Mensaje (multiline)
- **Validación:** Ambos campos requeridos
- **Envío:** `POST /auth/contact` con datos del usuario autenticado
- **Feedback:** Alerta de confirmación + navegación de regreso

### Canales de Contacto Directo

| Canal | Contacto |
|---|---|
| **Email** | soporte@nextmanager.com.mx |
| **Teléfono** | +52 614 215 20 82 |
| **WhatsApp** | Mensaje directo (deep link) |

### Horario de Atención
Lunes a Viernes, 9:00 AM - 6:00 PM (CST)

---

## Navegación y Estructura de Pantallas

### Flujo Principal
```
LandingPage → Login/Register → MonitorScreen (Dashboard)
```

### Drawer Navigation (menú lateral)
Desde cualquier pantalla principal, el usuario puede acceder al menú lateral con:
- Dashboard (Monitor)
- Reportes
- Bitácora
- Tareas
- Configuración

### Stack Navigation Interna
La app usa múltiples stacks anidados:
- **AuthStack:** Landing → Login → Register → ForgotPassword
- **PaymentStack:** PlanSelection → Payment
- **MainStack:** Incluye todas las pantallas principales + sub-pantallas como NotificationSettings, HelpCenter, Contact

---

## Endpoints de API

### Autenticación (`/auth`)
| Método | Endpoint | Descripción |
|---|---|---|
| POST | `/auth/login` | Login con email y contraseña |
| POST | `/auth/register` | Registro de nuevo usuario |
| POST | `/auth/forgot-password` | Solicitar recuperación de contraseña |
| POST | `/auth/reset-password` | Restablecer contraseña con código |
| POST | `/auth/refresh-token` | Renovar access token |
| GET | `/auth/notifications/settings` | Obtener preferencias de notificaciones |
| PUT | `/auth/notifications/settings` | Guardar preferencias de notificaciones |
| POST | `/auth/contact` | Enviar formulario de contacto |
| GET | `/auth/help-center/content` | Contenido del centro de ayuda |
| GET | `/auth/help-center/search` | Buscar artículos de ayuda |

### POS / Dashboard (`/pos`)
| Método | Endpoint | Descripción |
|---|---|---|
| GET | `/pos/monitor/:restaurantId` | Datos del dashboard en tiempo real |
| GET | `/pos/reports/:restaurantId` | Reportes con filtros (tipo, rango de fechas) |
| GET | `/pos/query/:restaurantId/bitacora` | Entradas de la bitácora gerencial |

### Pagos (`/payments`)
| Método | Endpoint | Descripción |
|---|---|---|
| GET | `/payments/plans` | Listado de planes disponibles |
| POST | `/payments/create-preference` | Crear preferencia de pago en Mercado Pago |

---

## Diseño y UX

### Sistema de Diseño
- **Paleta de colores:** Fondo oscuro (#0A0A0A, #121212, #1E1E1E), acento dorado (#FDB813, #F59E0B)
- **Glassmorphism:** Uso extensivo de `BlurView` con gradientes semitransparentes
- **Animaciones:** Spring animations para entradas, scale en press, fade transitions
- **Feedback háptico:** Vibraciones en iOS para interacciones importantes
- **Tipografía:** Sistema nativo del dispositivo con pesos de 400 a 800
- **Iconografía:** Feather Icons + Material Icons + Ionicons

### Responsive
- Layout adaptativo basado en `Dimensions.get('window')`
- Safe areas correctamente manejadas para iOS y Android
- Keyboard avoiding views para formularios
