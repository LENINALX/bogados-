# Bogados Mobile (Expo Go)

Aplicación móvil nativa para Android y iOS con Expo Go. Comparte la identidad visual de la web Bogados y consume directamente la API NestJS.

## Preparar el backend

1. Inicia PostgreSQL y la API siguiendo el `README.md` de la raíz del proyecto. La API debe escuchar en el puerto `3001`.
2. Android/iPhone y computadora deben estar en la misma red Wi-Fi. La app del teléfono no puede usar `localhost` para alcanzar la computadora.
3. Copia `.env.example` a `.env` y cambia `192.168.1.10` por la IPv4 local de la computadora (en Windows: `ipconfig`). La URL debe terminar en `/api/v1`.
4. Asegúrate de que el firewall de Windows permita conexiones entrantes al puerto `3001`. La API ya habilita CORS; React Native no está sujeto a la política CORS del navegador.

Ejemplo de `.env`:

```env
EXPO_PUBLIC_API_URL=http://192.168.1.25:3001/api/v1
```

## Iniciar Expo Go

```powershell
cd movile
npm install
npx expo start
```

Escanea el QR con Expo Go en Android o con la cámara en iPhone. Para emuladores también puedes usar `npm run android` o `npm run ios`.

## Funciones incluidas

- Inicio de sesión contra `POST /auth/login` con email, contraseña y código de firma.
- JWT guardado en AsyncStorage; sesión revalidada contra `GET /auth/me`.
- Resumen conectado a `GET /dashboard/stats`.
- Listado y detalle de casos según el rol (`/cases` o `/portal/cases`).
- Citas próximas desde `GET /appointments`.
- Navegación inferior a Inicio, Casos, Agenda y Perfil; cierre de sesión y recarga.

Cuenta demo (si se cargó la semilla del proyecto): `admin@demo.bogados`, contraseña `demo1234`, firma `firma-demo`.
