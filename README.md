# Sistema de Gestión Académica (`proyecto-api`)

Aplicación web desacoplada para la gestión académica (**Programas**, **Aprendices**, **Instructores**, **Cursos**, **Matrículas** y **Calificaciones**), construida con separación estricta de capas: **Frontend** (HTML, CSS/Tailwind, JavaScript modular con `fetch`), **Backend API** (PHP 8.3) y **Persistencia** (`json-server` sobre archivo JSON).

---

> **Nota sobre persistencia:** En este proyecto con Docker, el archivo [`data/message.json`](data/message.json) cumple la función de `db.json` como capa de persistencia para `json-server` (puerto interno `3000`), mientras el cliente web se sirve en `http://localhost:3000` y la API PHP en `http://localhost:8080/api`.

## Arquitectura del Proyecto

```text
proyecto-api/
├── docker-compose.yml          # Orquestación de db, backend y frontend
├── data/
│   └── message.json            # Archivo de persistencia JSON (colecciones)
├── db/
│   └── Dockerfile              # Servicio json-server@0.17.4
├── backend/
│   ├── Dockerfile              # Servicio PHP 8.3 + Apache
│   ├── index.php               # Router REST (GET, POST, PUT, PATCH, DELETE)
│   └── src/                    # DbClient, Validator, Enricher, Response
└── frontend/
    ├── Dockerfile              # Servicio Nginx Alpine
    ├── index.html              # Estructura de la interfaz (responsive & minimalista)
    ├── css/
    │   └── styles.css          # Estilos complementarios y animaciones
    └── js/
        ├── api.js              # Módulo dedicado al consumo HTTP (fetch)
        ├── entities.js         # Definición de columnas y formularios
        └── app.js              # Lógica de interfaz, validaciones y eventos
```

---

## Cómo Ejecutar el Proyecto

### Requisitos previos
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) instalado y en ejecución.

### 1. Levantar los servicios (Base de datos, Backend y Frontend)
```bash
docker compose up -d --build
```

### 2. URLs de acceso
- **Frontend (Cliente Web local):** [http://localhost:3000](http://localhost:3000)
- **Túnel público (Cloudflare Tunnel):** [https://geology-accurately-rejected-alto.trycloudflare.com](https://geology-accurately-rejected-alto.trycloudflare.com)
- **Backend API REST:** [http://localhost:8080/api](http://localhost:8080/api) (también proxied en `/api` desde el frontend)
- **Verificación de salud:** [http://localhost:8080/api/health](http://localhost:8080/api/health)

> **Para volver a exponer el túnel con Docker:**
> ```bash
> docker run -d --name proyecto-api-tunnel --network proyecto-api_app-network cloudflare/cloudflared:latest tunnel --no-autoupdate --url http://frontend:80
> ```

### 3. Monitorear logs del servidor en consola
Para observar en tiempo real todas las peticiones HTTP (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`) recibidas por el backend y `json-server`:
```bash
docker compose logs -f db backend
```

---

## Funcionalidades Implementadas

- **Consultas (`GET`):**
  - Listado de **Aprendices** (documento, nombres, apellidos, correo, ciudad y estado).
  - Oferta académica de **Programas** y **Cursos** con duración e intensidad horaria.
  - Historial de **Calificaciones** resaltando visualmente las notas inferiores a `3.0`.
- **Creación (`POST`):**
  - Registro de **Aprendices** con **validación previa de documento duplicado** en el cliente antes de enviar la petición.
  - Registro de **Matrículas** mediante listas desplegables dinámicas alimentadas desde `aprendices` y `cursos`.
- **Actualización parcial (`PATCH`) y completa (`PUT`):**
  - Acción rápida por fila/tarjeta en **Aprendices** para alternar el estado entre `Activo` e `Inactivo` mediante **`PATCH`**.
  - Edición completa de registros mediante modal (`PUT`).
- **Eliminación (`DELETE`):**
  - Borrado de registros previa confirmación en modal.
- **Manejo de protocolo HTTP y errores:**
  - Monitor en tiempo real de la última respuesta HTTP (`200 OK`, `201 Created`, `404 Not Found`) y retroalimentación en notificaciones.
  - Botón **"Probar error 404"** en la barra lateral para simular una consulta a un ID inexistente (`/api/aprendices/999999`), capturar el `404 Not Found` y mostrar una alerta amigable sin bloquear la aplicación.
- **Diseño UI minimalista y responsive:**
  - Adaptado a móviles pequeños (`1` columna en tarjetas), tablets (`2` columnas) y escritorio (`tabla` completa + barra lateral fija).

---

## Evidencia de Ejecución y Persistencia

1. **Consola + Navegador:** Al ejecutar `docker compose logs -f db backend` mientras se interactúa con `http://localhost:3000`, se visualizan los códigos `200`, `201` y `404` de cada operación (ver registro guardado en [`capturas/05-logs-servidor.txt`](capturas/05-logs-servidor.txt)).
2. **Persistencia verificada:** Todas las operaciones `POST`, `PUT`, `PATCH` y `DELETE` realizadas desde el frontend se persisten directamente en [`data/message.json`](data/message.json).

### Capturas de Pantalla (`capturas/`)

#### 1. Panel Principal (Escritorio)
![Dashboard Escritorio](capturas/01-dashboard-escritorio.png)

#### 2. Actualización de Estado con `PATCH` (`200 OK`)
![Aprendices PATCH 200 OK](capturas/02-aprendices-patch-200.png)

#### 3. Prueba Controlada de Error `404 Not Found`
![Prueba Error 404](capturas/03-prueba-error-404.png)

#### 4. Vista Móvil Responsive (`360x740`)
![Vista Móvil Responsive](capturas/04-vista-movil-responsive.png)

#### 5. Registros de Actividad (`logs`) en Consola del Servidor
![Logs del Servidor](capturas/05-logs-servidor.png)
