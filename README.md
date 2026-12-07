# CyberNet — Sistema de Gestión y Reservas de Cybercafé

Aplicación web full-stack para la administración de un cybercafé, que permite a los clientes registrarse, recargar saldo y reservar computadores por fecha y bloque horario, mientras los administradores gestionan tarifas, mantenimiento de equipos, sesiones presenciales y cobros en tiempo real.

## URL Pública de Despliegue

- **Aplicación en producción:** `http://54.164.207.243/`
- **Repositorio:** `https://github.com/HumbleGravy5/CyberNet-Web1`

## Credenciales de Acceso (Evaluación)

Para probar el **Panel Operativo** (`paneldecontrol.html`) y la **Vista Administrador** (`admin.html`), iniciar sesión en `login.html` con la siguiente cuenta:

- **Correo:** `admin`
- **Contraseña:** `123456`

*(Para probar el flujo de cliente, se puede crear una cuenta nueva directamente desde `registro.html`).*

---

## Arquitectura y Tecnologías

- **Frontend:** HTML5, CSS3, JavaScript y [Alpine.js](https://alpinejs.dev/).
- **Backend:** Node.js + Express (`server.js`).
- **Base de Datos:** MongoDB (vía Mongoose) corriendo localmente en `127.0.0.1:27017` sin exposición pública.
- **Autenticación y Seguridad:**
  - Contraseñas encriptadas con `bcryptjs` (nunca se exponen hashes ni secretos en las respuestas de la API).
  - Sesiones mediante **JWT** (`jsonwebtoken`) enviadas en el header `Authorization: Bearer <token>`.
  - Control de acceso basado en roles (`cliente` y `administrador`) validado en el servidor.
  - Datos privados (saldo y reservas) asociados estrictamente al `usuarioId` del token autenticado.
- **Despliegue en AWS EC2 (Ubuntu Server):**
  - **Nginx** como servidor web para las vistas estáticas (`/var/www/html`) y proxy inverso redirigiendo `/api/` hacia `http://127.0.0.1:3000`.
  - **PM2** para la ejecución continua y administración del proceso de Express (`cybernet-api`).
  - Variables de entorno y secretos gestionados mediante archivo `.env` en el servidor (excluido del repositorio).

---

## Estructura del Proyecto

```text
CyberNet-Web1/
├── backend/
│   ├── server.js           # API REST en Express, modelos Mongoose y middlewares JWT/roles
│   ├── package.json        # Dependencias del backend (express, mongoose, bcryptjs, jsonwebtoken)
│   ├── package-lock.json
│   └── .env                # Variables de entorno (solo en servidor, excluido en .gitignore)
├── index.html              # Página de inicio pública
├── registro.html           # Registro de nuevos clientes
├── login.html              # Inicio de sesión (clientes y administrador)
├── login.js                # Lógica de autenticación y almacenamiento del JWT
├── reserva.html            # Portal de reservas y recarga de saldo de clientes
├── reserva.js              # Consumo de API protegida para reservas por fecha y horario
├── paneldecontrol.html     # Panel Operativo (solo administrador)
├── script.js               # Lógica del Panel Operativo (sesiones presenciales, cobros e historial)
├── admin.html              # Panel de Administración de tarifas y mantenimiento (solo administrador)
├── admin.js                # Lógica de actualización de tarifas y estado de equipos
├── style.css               # Estilos globales de la aplicación
├── .gitignore              # Exclusión de node_modules y archivos .env
└── README.md               # Documentación del proyecto
```

---

## Funcionalidades Principales

### 1. Portal de Clientes (`registro.html`, `login.html`, `reserva.html`)
- Registro e inicio de sesión con validación en backend y emisión de JWT.
- Recarga de saldo persistente en MongoDB.
- Consulta de equipos disponibles filtrados por **fecha** y **bloque horario** (`09:00 - 10:00` hasta `21:00 - 22:00`).
- Bloqueo en tiempo real: un computador reservado por otro cliente, ocupado desde el Panel Operativo o en mantenimiento no puede volver a reservarse en el mismo horario.
- Visualización de **Mis Reservas Guardadas** (con fecha, horario, categoría, precio y estado) y cancelación de reservas pendientes.

### 2. Panel Operativo (`paneldecontrol.html`)
- Acceso exclusivo para usuarios con rol `administrador`.
- Vista en tiempo real del estado de los computadores (`PC-01` a `PC-08`) por fecha y bloque horario (`Libre`, `Reservada`, `En Curso`, `Mantenimiento`).
- Inicio de sesiones presenciales (bloquea el PC automáticamente en el portal web para ese horario).
- Cobro de reservas web o sesiones presenciales en **Efectivo** o descontando directamente del **Saldo** del cliente registrado.
- Resumen diario de equipos disponibles, sesiones activas, recaudación total e **Historial de Sesiones Finalizadas** persistente en MongoDB.

### 3. Panel de Administración (`admin.html`)
- Modificación de tarifas en MongoDB con sincronización automática hacia los precios de los equipos según su categoría (`Office`, `CloudePro`, `Zona Estudio`).
- Control de mantenimiento de equipos (`disponible` / `mantenimiento`), impidiendo deshabilitar equipos con reservas activas.

---

## Flujo de Autenticación con JWT

1. **Registro (`POST /api/registro`):** El usuario envía nombre, correo y contraseña. El servidor valida los datos, encripta la contraseña con `bcryptjs` (salt rounds: 10) y guarda el usuario en MongoDB con rol `cliente`.
2. **Inicio de sesión (`POST /api/login`):** El servidor busca el correo en MongoDB y compara la contraseña con `bcrypt.compare()`. Si es correcta, firma un **JSON Web Token (JWT)** con `JWT_SECRET` y expiración (`JWT_EXPIRES_IN=2h`) incluyendo `{ id, email, rol }`.
3. **Almacenamiento en el cliente:** El frontend guarda el token en `localStorage` y lo adjunta en cada solicitud protegida mediante la cabecera:
   `Authorization: Bearer <TOKEN>`
4. **Validación en cada petición (`autenticarJWT` y `soloAdmin`):** Antes de ejecutar cualquier ruta protegida, el middleware verifica la firma y vigencia del token. Si falta, es inválido o expiró, responde `401 Unauthorized` y el frontend redirige automáticamente a `login.html`. Para rutas administrativas, `soloAdmin` exige además `rol === 'administrador'` (en caso contrario responde `403 Forbidden`).

---

## Colecciones en MongoDB (`cybernet`)

1. **`usuarios`**: `nombre`, `email`, `password` (hash), `rol` (`cliente` | `administrador`), `saldo`.
2. **`equipos`**: `id_equipo`, `tipo`, `precio`, `estado` (`disponible` | `mantenimiento`).
3. **`tarifas`**: `id_tarifa`, `descripcion`, `precio`, `moneda`, `minutos`.
4. **`reservas`**: `usuarioId`, `clienteNombre`, `equipo`, `tipo`, `precio`, `fecha`, `horario`, `origen` (`web` | `operativo`), `estado` (`Reservada` | `En Curso` | `Cobrada` | `Cancelada`), `metodoPago`.

*(Al iniciar por primera vez con colecciones vacías, `server.js` ejecuta automáticamente `inicializarDatosBase()` para cargar las tarifas y equipos iniciales).*

---

## Migración desde Archivos JSON Estáticos (Eliminación de Archivos Legacy)

En la versión anterior del proyecto, los datos se cargaban desde archivos locales estáticos y se simulaban cambios en `localStorage`. Con la migración completa a **Node.js + Express + MongoDB**, dichos archivos fueron eliminados del proyecto por los siguientes motivos:

- **`usuario.json` / `usuarios.json`:** Eliminado por **seguridad**. Mantener credenciales en texto plano en archivos públicos del frontend o en el repositorio expone datos sensibles. Ahora los usuarios se almacenan en MongoDB con contraseñas encriptadas mediante `bcryptjs` y autenticación por JWT.
- **`equipos.json` y `servicios.json`:** Eliminados para garantizar **persistencia y sincronización en tiempo real**. Anteriormente los cambios de estado o mantenimiento solo se guardaban en `localStorage` del navegador del administrador. Ahora todos los equipos se consultan y actualizan centralmente desde MongoDB (`/api/equipos` y `/api/operativo/sala`).
- **`tarifas.json`:** Eliminado para evitar **desincronización de precios**. Las tarifas ahora residen en la colección `tarifas` de MongoDB (`/api/tarifas`), permitiendo que cualquier modificación desde `admin.html` actualice inmediatamente los precios de los equipos y el cobro real en `reserva.html` y `paneldecontrol.html`.

---

## Endpoints de la API

### Rutas Públicas
| Método | Ruta | Descripción |
| :--- | :--- | :--- |
| `POST` | `/api/registro` | Registra un nuevo usuario (`rol: cliente`) con contraseña hasheada. |
| `POST` | `/api/login` | Valida credenciales y retorna el JWT junto al perfil público. |
| `GET` | `/api/tarifas` | Obtiene el listado actual de tarifas desde MongoDB. |
| `GET` | `/api/horarios` | Devuelve los bloques horarios disponibles para reservas. |

### Rutas Protegidas (Requieren JWT)
| Método | Ruta | Descripción |
| :--- | :--- | :--- |
| `GET` | `/api/perfil` | Retorna los datos y saldo actual del usuario autenticado. |
| `POST` | `/api/saldo/recargar` | Suma saldo a la cuenta del usuario autenticado. |
| `GET` | `/api/equipos` | Lista los equipos y su disponibilidad real para una `fecha` y `horario`. |
| `GET` | `/api/reservas` | Lista únicamente las reservas pertenecientes al usuario autenticado. |
| `POST` | `/api/reservas` | Crea una reserva validando disponibilidad, mantenimiento y precio real en BD. |
| `DELETE` | `/api/reservas/:id` | Cancela una reserva propia pendiente de cobro. |

### Rutas Exclusivas de Administrador (Requieren JWT + `rol: administrador`)
| Método | Ruta | Descripción |
| :--- | :--- | :--- |
| `PUT` | `/api/tarifas` | Actualiza tarifas y sincroniza precios de los equipos en MongoDB. |
| `PUT` | `/api/equipos/:id_equipo/estado` | Cambia un equipo entre `disponible` y `mantenimiento`. |
| `GET` | `/api/operativo/sala` | Retorna el estado de la sala por fecha/horario, recaudación e historial del día. |
| `POST` | `/api/operativo/iniciar` | Inicia una sesión presencial en un equipo libre. |
| `POST` | `/api/operativo/cobrar/:id` | Cobra una reserva (`efectivo` o `saldo`), registra el pago y libera el equipo. |

---

## Configuración e Instalación en Servidor (Ubuntu / AWS EC2)

### Variables de Entorno (`backend/.env`)
Crear el archivo `backend/.env` en el servidor (no subir este archivo a Git):

```env
PORT=3000
MONGO_URI=mongodb://127.0.0.1:27017/cybernet
JWT_SECRET=tu_clave_secreta_segura
JWT_EXPIRES_IN=2h
```

### Despliegue
1. **Instalar dependencias del backend:**
   ```bash
   cd ~/CyberNet-Web1/backend
   npm install
   ```
2. **Iniciar la API con PM2:**
   ```bash
   pm2 start server.js --name cybernet-api
   pm2 save
   ```
3. **Configurar proxy inverso en Nginx (`/etc/nginx/sites-available/default`):**
   ```nginx
   location /api/ {
       proxy_pass [http://127.0.0.1:3000](http://127.0.0.1:3000);
       proxy_http_version 1.1;
       proxy_set_header Host $host;
       proxy_set_header X-Real-IP $remote_addr;
   }
   ```
   Recargar Nginx:
   ```bash
   sudo nginx -t && sudo systemctl reload nginx
   ```

---

## Guía de Pruebas y Verificación

### 1. Registro e inicio de sesión (datos válidos e inválidos)
- **Registro inválido (contraseña < 6 caracteres):**
  ```bash
  curl -i -X POST [http://54.164.207.243/api/registro](http://54.164.207.243/api/registro) \
    -H "Content-Type: application/json" \
    -d '{"nombre":"Test","email":"test@correo.cl","password":"123"}'
  ```
  *Resultado esperado:* `400 Bad Request`.
- **Registro válido:**
  ```bash
  curl -i -X POST [http://54.164.207.243/api/registro](http://54.164.207.243/api/registro) \
    -H "Content-Type: application/json" \
    -d '{"nombre":"Usuario Prueba","email":"prueba@correo.cl","password":"password123"}'
  ```
  *Resultado esperado:* `201 Created` (si se repite el correo, responde `409 Conflict`).
- **Login inválido (contraseña incorrecta):**
  ```bash
  curl -i -X POST [http://54.164.207.243/api/login](http://54.164.207.243/api/login) \
    -H "Content-Type: application/json" \
    -d '{"email":"prueba@correo.cl","password":"incorrecta"}'
  ```
  *Resultado esperado:* `401 Unauthorized`.
- **Login válido:**
  ```bash
  curl -i -X POST [http://54.164.207.243/api/login](http://54.164.207.243/api/login) \
    -H "Content-Type: application/json" \
    -d '{"email":"prueba@correo.cl","password":"password123"}'
  ```
  *Resultado esperado:* `200 OK` con el `token` JWT y el perfil público del usuario (sin `password`).

### 2. Rechazo de rutas internas sin un JWT válido
```bash
curl -i [http://54.164.207.243/api/perfil](http://54.164.207.243/api/perfil)
curl -i [http://54.164.207.243/api/reservas](http://54.164.207.243/api/reservas)
curl -i [http://54.164.207.243/api/equipos](http://54.164.207.243/api/equipos)
```
*Resultado esperado:* Todas responden `401 Unauthorized` (`Token no proporcionado`).

### 3. Rechazo de un token inválido o vencido
```bash
curl -i [http://54.164.207.243/api/perfil](http://54.164.207.243/api/perfil) \
  -H "Authorization: Bearer token.invalido.o.vencido"
```
*Resultado esperado:* `401 Unauthorized` (`Token inválido o vencido`). En el navegador, si se modifica o expira el token en `localStorage`, el sistema cierra la sesión y redirige a `login.html`.

### 4. Aislamiento de datos privados entre usuarios
1. Registrar dos cuentas distintas (`usuarioA@correo.cl` y `usuarioB@correo.cl`) desde `registro.html`.
2. Iniciar sesión con **Usuario A**, recargar saldo y crear una reserva en `reserva.html`.
3. Cerrar sesión e iniciar sesión con **Usuario B**: verificar que su saldo y su lista de *Mis Reservas Guardadas* están vacíos (no ve los datos de Usuario A).
4. Intentar cancelar una reserva de Usuario A usando el token de Usuario B:
   ```bash
   curl -i -X DELETE [http://54.164.207.243/api/reservas/](http://54.164.207.243/api/reservas/)<ID_RESERVA_USUARIO_A> \
     -H "Authorization: Bearer <TOKEN_USUARIO_B>"
   ```
   *Resultado esperado:* `404 Not Found` (`Reserva no encontrada o no autorizada`).

### 5. Persistencia de datos tras reiniciar la API
1. Crear una reserva en `reserva.html` o modificar una tarifa en `admin.html`.
2. Reiniciar el proceso de la API en el servidor:
   ```bash
   pm2 restart cybernet-api
   ```
3. Recargar la página (`Ctrl + F5`).
*Resultado esperado:* El saldo, las tarifas actualizadas, los estados de mantenimiento y las reservas persisten intactos desde MongoDB.

### 6. Comunicación del frontend publicado con la API mediante Nginx
1. Abrir `http://54.164.207.243/login.html` en el navegador y presionar `F12` → pestaña **Network (Red)**.
2. Iniciar sesión y navegar por `reserva.html`, `paneldecontrol.html` y `admin.html`.
*Resultado esperado:* Todas las peticiones a `/api/*` se realizan hacia `http://54.164.207.243` (puerto 80, sin exponer el puerto 3000) y devuelven `200 OK`, confirmando el proxy inverso de Nginx hacia `127.0.0.1:3000`.

