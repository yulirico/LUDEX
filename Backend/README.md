# Configuración de la base de datos

La guía principal de instalación, configuración, ejecución y despliegue está en el [README del proyecto](../README.md). Este archivo conserva notas específicas sobre PostgreSQL y la carga de datos.

El backend usa PostgreSQL y la variable de entorno `DATABASE_URL`. Render debe conectarse a una base PostgreSQL administrada por un proveedor externo; el disco local del servicio gratuito no es persistente.

## Render

1. Crea una base de datos PostgreSQL en el proveedor elegido y copia su URL de conexión con SSL habilitado.
2. En Render, abre el servicio `ludex` y ve a **Environment**.
3. Añade `DATABASE_URL` con la URL de conexión completa y guarda los cambios.
4. Configura `NODE_ENV=production`, `JWT_SECRET`, `ADMIN_PASSWORD` y `GEMINI_API_KEY` en las variables de entorno. Usa una clave JWT larga y aleatoria y una contraseña administrativa de al menos 12 caracteres.
5. Ejecuta `npm run seed` una vez para crear o actualizar la cuenta administradora y cargar el contenido educativo. En producción no se crean cuentas de demostración.

Al actualizar una instalación existente, usa `npm run seed:content` para importar prácticas, actividades y lecciones nuevas. Este comando no cambia usuarios ni contraseñas y no sobrescribe registros existentes. `npm run seed` también carga el contenido, pero en producción restablece la contraseña de `admin` usando `ADMIN_PASSWORD`.

No publiques ni compartas la URL: contiene las credenciales de la base. Si falta `DATABASE_URL` o la conexión falla, el backend registra el error y no inicia.

## Desarrollo local

Copia `Backend/.env.example.txt` como `Backend/.env` y configura `DATABASE_URL`, `JWT_SECRET`, `ADMIN_PASSWORD`, `DEMO_PASSWORD` y `GEMINI_API_KEY`. Usa contraseñas propias; el seed no incluye credenciales predeterminadas. Luego ejecuta:

```sh
cd Backend
npm run seed
npm start
```

Para importar solo contenido nuevo sin modificar las cuentas existentes:

```sh
npm run seed:content
```

La configuración de `.env` no debe subirse al repositorio.
