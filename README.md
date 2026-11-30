# LUDEX — instalación y configuración

Guía de instalación local y despliegue basada en los scripts y la configuración actuales del repositorio.

## 1. Requisitos

- Git para descargar el repositorio. Al ser privado, la cuenta de GitHub debe tener acceso.
- Node.js `20.19.0` y npm; la versión está indicada en `.node-version`.
- Conexión a Internet.
- Una base PostgreSQL accesible. Para producción se puede usar Neon.
- Navegador moderno.

## 2. Descargar el proyecto

En PowerShell:

```powershell
git clone https://github.com/yulirico/LUDEX-software-educativo3.0.git
Set-Location .\LUDEX-software-educativo3.0
```

Si ya tienes el repositorio, abre una terminal en su carpeta raíz.

## 3. Instalar dependencias y compilar

Ejecuta estos comandos desde la raíz del repositorio:

```powershell
npm ci --prefix Backend
npm ci --prefix Frontend
npm run build --prefix Frontend
```

El backend y el frontend tienen sus propios `package.json` y archivos de bloqueo. No ejecutes `npm install` o `npm start` desde la raíz: allí no hay un `package.json`.

## 4. Configurar variables de entorno

Crea el archivo local de configuración:

```powershell
Copy-Item .\Backend\.env.example.txt .\Backend\.env
```

Edita `Backend/.env` y reemplaza todos los valores de ejemplo:

| Variable | Uso |
|---|---|
| `NODE_ENV` | Usa `development` para desarrollo local y `production` en Render. |
| `PORT` | Puerto local del backend; por defecto, `4000`. Render proporciona su propio puerto. |
| `DATABASE_URL` | URL completa de conexión PostgreSQL. Para Neon, cópiala desde **Connect**; mantenla privada. |
| `JWT_SECRET` | Secreto largo, aleatorio y privado para firmar las sesiones. |
| `FRONTEND_ORIGIN` | Origen autorizado por CORS. En local: `http://localhost:5173`. En Render, usa el origen exacto del frontend si está separado; no agregues una barra final. |
| `ADMIN_PASSWORD` | Contraseña inicial de la cuenta `admin`; mínimo 12 caracteres. |
| `DEMO_PASSWORD` | Contraseña compartida por las cuentas demo locales; mínimo 8 caracteres. Solo se requiere al sembrar en desarrollo. |
| `GEMINI_API_KEY` | Clave para habilitar las respuestas de Ludi. La aplicación puede arrancar sin ella, pero el chat no podrá consultar Gemini. |

No publiques `Backend/.env`, la URL de PostgreSQL, claves API ni respaldos. Usa una base o rama de desarrollo separada: ejecutar el seed en desarrollo crea cuentas demo y actualiza las contraseñas de `admin` y de esas cuentas.

## 5. Crear el esquema e inicializar datos

El backend usa PostgreSQL mediante `pg`. Al iniciar, `db.initialize()` verifica que exista `DATABASE_URL` y crea las tablas que falten. No hay un comando independiente de migraciones en los scripts actuales.

Para una base nueva destinada a **desarrollo**, con `NODE_ENV=development` y las contraseñas configuradas en `.env`, ejecuta una vez desde la raíz:

```powershell
npm run seed --prefix Backend
```

Este comando crea o actualiza la cuenta administradora, agrega los datos educativos iniciales y crea estas cuentas de prueba:

- Administrador: `admin`
- Docente: `docente.6a`
- Estudiantes: `ana.martinez` y `luis.torres`

La contraseña de `admin` es la definida en `ADMIN_PASSWORD`; las cuentas demo comparten `DEMO_PASSWORD`. El seed actualiza esas contraseñas si vuelve a ejecutarse.

En una base de **producción**, configura `NODE_ENV=production` antes de sembrar. El seed no crea las cuentas demo y establece la contraseña de `admin` con `ADMIN_PASSWORD`. Ejecútalo una sola vez en la base correcta; no lo agregues al comando de compilación ni al de inicio.

Después de inicializar el esquema y cargar los datos base, puedes importar preguntas, actividades de descubrimiento y lecciones nuevas, sin modificar cuentas ni contraseñas:

```powershell
npm run seed:content --prefix Backend
```

Este importador evita insertar registros de contenido que ya existan. No migra usuarios ni progreso.

### Restaurar o migrar una base existente

El seed no es una herramienta para transferir usuarios, contraseñas o progreso. Para restaurar un respaldo PostgreSQL se debe utilizar una herramienta PostgreSQL compatible con el formato del archivo. Un dump SQL de SQLite no se puede restaurar directamente en PostgreSQL; requiere una migración entre motores. Si la base contiene datos personales de estudiantes, la migración debe realizarla la persona autorizada por la institución y el respaldo debe mantenerse privado.

## 6. Ejecutar localmente

Abre dos terminales en la raíz del repositorio.

**Terminal 1 — backend:**

```powershell
npm start --prefix Backend
```

El backend inicia en `http://localhost:4000`. Espera el mensaje de que está escuchando antes de abrir el frontend.

**Terminal 2 — frontend de desarrollo:**

```powershell
npm run dev --prefix Frontend
```

Abre en el navegador `http://localhost:5173`. Vite reenvía las solicitudes `/api` al backend en `http://localhost:4000`.

### Ejecutar el build de producción local

Después de compilar el frontend:

```powershell
npm start --prefix Backend
```

Abre `http://localhost:4000`. Express sirve el frontend compilado desde `Frontend/dist` junto con la API.

## 7. Configurar Render y Neon

En Render crea o abre el servicio web conectado al repositorio:

- **Root Directory:** vacío, en la raíz del repositorio.
- **Build Command:**

  ```bash
  npm ci --prefix Backend && npm ci --prefix Frontend && npm run build --prefix Frontend
  ```

- **Start Command:**

  ```bash
  npm start --prefix Backend
  ```

- **Health Check Path:** `/api/health`

En **Environment**, configura al menos `NODE_ENV=production`, `DATABASE_URL`, `JWT_SECRET` y `ADMIN_PASSWORD`. Agrega `GEMINI_API_KEY` si se habilita Ludi. Si el frontend y el backend usan el mismo dominio, establece `FRONTEND_ORIGIN` con el origen exacto de Render, por ejemplo `https://tu-servicio.onrender.com`.

Usa en `DATABASE_URL` la cadena de conexión PostgreSQL de Neon con SSL. No la incluyas en el repositorio ni en capturas. Guarda las variables y vuelve a desplegar. El backend debe iniciar solo después de conectar con PostgreSQL e inicializar el esquema.

Si la base de Neon está vacía, ejecuta el seed una sola vez con las variables de producción apuntando a esa base. Si Render ofrece Shell, ejecuta desde la raíz:

```bash
npm run seed --prefix Backend
```

No ejecutes este comando si los datos ya se cargaron: en producción restablece la contraseña de `admin` a `ADMIN_PASSWORD`. La cuenta `admin` no se crea hasta ejecutar el seed.

## 8. Verificar la instalación

1. Confirma que el backend inició sin errores de base de datos.
2. En local, abre `http://localhost:4000/api/health`; en Render, abre `https://tu-servicio.onrender.com/api/health`. Debe responder un JSON con `"ok": true`.
3. Abre la aplicación en el navegador y verifica la pantalla de inicio de sesión.
4. Inicia sesión con una cuenta creada por el seed o por el administrador.
5. Comprueba los módulos y los permisos del rol utilizado.
6. Para validar almacenamiento, realiza una actividad de prueba y revisa el resultado con una consulta autorizada en la base de datos.

La ruta de salud confirma que el servicio está respondiendo; para comprobar la persistencia, también se debe verificar una operación real de lectura/escritura.

## 9. Pruebas y solución de problemas

Ejecuta las pruebas backend y el build frontend desde la raíz:

```powershell
npm test --prefix Backend
npm run build --prefix Frontend
```

| Mensaje o síntoma | Revisión |
|---|---|
| `ENOENT ... package.json` en la raíz | Usa los comandos con `--prefix Backend` o `--prefix Frontend`. |
| `Cannot find module 'dotenv'` en Render | Comprueba que el Build Command instale las dependencias de Backend y vuelve a desplegar. |
| `Falta configurar JWT_SECRET` | Añade `JWT_SECRET` en las variables de entorno del servicio y despliega otra vez. |
| Error al conectar con PostgreSQL | Revisa que `DATABASE_URL` corresponda a Neon, incluya SSL y apunte al proyecto, base y rama correctos. No compartas la URL en reportes. |
| Error CORS `Origen no permitido` | Configura `FRONTEND_ORIGIN` con el origen exacto desde el cual se abre la aplicación. |
| `EADDRINUSE` local | El puerto ya está en uso. Detén la instancia anterior o configura un puerto disponible y actualiza el proxy de Vite. |

## 10. Scripts vigentes

| Ubicación | Comando | Función |
|---|---|---|
| Backend | `npm start --prefix Backend` | Inicia API y, si existe el build, sirve el frontend. |
| Backend | `npm run seed --prefix Backend` | Inicializa datos del sistema y cuentas según `NODE_ENV`. |
| Backend | `npm run seed:content --prefix Backend` | Importa solo contenido educativo faltante. |
| Backend | `npm test --prefix Backend` | Ejecuta pruebas con Node.js. |
| Frontend | `npm run dev --prefix Frontend` | Inicia Vite para desarrollo. |
| Frontend | `npm run build --prefix Frontend` | Compila los recursos estáticos para producción. |

## Documentación relacionada

- [Backend/README.md](./Backend/README.md): notas sobre la base de datos y su configuración.
- [diagrama-entidad-relacion.png](./diagrama-entidad-relacion.png): diagrama de datos disponible en el repositorio.
- [Estructura_Proyecto_LUDEX.png](./Estructura_Proyecto_LUDEX.png): estructura visual del proyecto.
