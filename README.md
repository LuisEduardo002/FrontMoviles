# NFHunter · App móvil

Juego de exploración urbana en Manizales: busca etiquetas NFC o QR en la ciudad, valida tu presencia con GPS, colecciona cartas y sube en el ranking.

> "Cada esquina guarda una historia. Cada tag, un trofeo."

*APK:* https://github.com/LuisEduardo002/FrontMoviles/releases/download/v1.0/NFHunter-v1.0.apk
*Backend:* https://github.com/AndresM15/NFHunter_Backend
*API desplegada:* https://nfhunter-backend.onrender.com/api/docs

## Integrantes
Daniel Espitia, Felipe Tarapues, Luis García y Andrés Montoya.

## Funcionalidades
- *Jugador:* eventos, escaneo por NFC, QR o código, mapa, acertijos, álbum, ranking, tarjeta compartible, chat y recordatorio de eventos.
- *Administrador:* panel, gestión de eventos, etiquetas y usuarios, y moderación del chat.

## Arquitectura

text
App Expo  ── HTTPS (REST) y Socket.io…
[2:58 p. m., 30/11/2026] Andres: # NFHunter · App móvil

Juego de exploración urbana en Manizales: busca etiquetas NFC o QR en la ciudad, valida tu presencia con GPS, colecciona cartas y sube en el ranking.

> "Cada esquina guarda una historia. Cada tag, un trofeo."

- *APK:* PENDIENTE
- *Backend:* https://github.com/AndresM15/NFHunter_Backend
- *API desplegada:* https://nfhunter-backend.onrender.com/api/docs

*Integrantes:* Daniel Espitia, Felipe Tarapues, Luis García y Andrés Montoya.

## Funcionalidades

### Jugador
| Pestaña | Qué permite |
|---|---|
| Eventos | Eventos en curso, próximos y finalizados, con avance y chat de cada uno |
| Escanear | Registrar un tag por NFC (solo Android), QR o código escrito, y ver la carta ganada |
| Mapa | Posición del jugador y tags con ubicación visible, marcados si ya los encontró |
| Chat | Sala general y salas por evento, en vivo |
| Ranking | Puntaje general o por evento |
| Perfil | Foto, estadísticas, álbum de cartas y tarjeta de cazador para compartir |

- *Botón flotante "Escanear":* en la lista de eventos, abre la cámara directamente.
- *Acertijos:* en un evento en curso, responder la pista de un tag oculto revela su ubicación.
- *Recordatorios:* en un evento próximo, "Recordarme 1 h antes" programa una notificación local. Al tocarla se abre el evento. Se cancela o reprograma si el evento cambia.
- *Permisos:* si se niega la cámara o la ubicación, la app lo explica y lleva a Ajustes.

### Administrador
Panel de resumen, gestión de eventos, tags (con acertijo y QR) y usuarios, y moderación del chat.

## Arquitectura

text
App Expo ── REST (HTTPS) y Socket.io ──▶️ API NestJS (Render) ──▶️ PostgreSQL + PostGIS (Neon)
   ├── Google Maps (mapa en Android)
   └── Notificaciones locales (en el dispositivo)


Flujo por capas: app/ (rutas) → src/components/ (vista) → src/hooks/ (lógica) → src/api/ (endpoints; client.ts es el único que usa fetch).

| Carpeta | Contenido |
|---|---|
| app/ | Rutas de expo-router |
| src/components/ | Componentes por dominio |
| src/session/ | Sesión; token en SecureStore |
| src/theme/ | Tokens de diseño |
| src/utils/ | NFC, notificaciones, escaneo y formatos |
| src/config/ | Dirección del backend |
| src/types.ts | Contrato con la API |

*Stack:* TypeScript, Expo SDK 57, React Native 0.86, expo-router, NativeWind, react-hook-form, react-native-maps, react-native-nfc-manager, expo-camera, expo-location, expo-notifications y socket.io-client.

## Instalación

Requisitos: Node.js, Android SDK y un celular Android.

bash
git clone https://github.com/LuisEduardo002/FrontMoviles.git
cd FrontMoviles
npm ci
cp .env.example .env
npx expo run:android


Con el development build ya instalado:

bash
npx expo start --dev-client


NFC, mapa y notificaciones se prueban en una compilación propia, no en Expo Go.

## Variables de entorno

| Variable | Descripción |
|---|---|
| EXPO_PUBLIC_API_URL | URL del backend, sin / final. Producción: https://nfhunter-backend.onrender.com |
| GOOGLE_MAPS_ANDROID_KEY | Clave de Maps SDK for Android; sin ella el mapa se ve gris |

El archivo .env no se sube al repositorio.

## Generar el APK

1. Crear ambas variables en el entorno preview de EAS.
2. Agregar "environment": "preview" al perfil preview de eas.json.
3. Compilar:

bash
npx eas-cli build --platform android --profile preview


## Verificación

bash
npx tsc --noEmit


## Diseño
Estilo cyberpunk en modo oscuro. Ver dict_style.md y ESTILOS.md; los tokens están en src/theme/tokens.js.

## Limitaciones
- La lectura NFC es solo para Android.
- No hay notificaciones push; los recordatorios son locales.
- El servidor gratuito puede tardar cerca de un minuto en despertar.
