# Sistema de Gestión Académica (`proyecto-api`)

Aplicación web desacoplada para la gestión académica (**Programas**, **Aprendices**, **Instructores**, **Cursos**, **Matrículas** y **Calificaciones**), construida con separación estricta de capas: **Frontend** (HTML, CSS/Tailwind, JavaScript modular con `fetch`), **Backend API** (PHP 8.3) y **Persistencia** (`json-server` sobre archivo JSON).

---

> **Nota sobre persistencia:** En este proyecto con Docker, el archivo [`data/message.json`](data/message.json) cumple la función de `db.json` como capa de persistencia para `json-server` (puerto interno `3000`), mientras el cliente web se sirve en `http://localhost:3000` y la API PHP en `http://localhost:8080/api`.

## Público Objetivo y Marco Normativo

Este proyecto está dirigido al **SENA (Servicio Nacional de Aprendizaje)** para apoyar la gestión académica de programas de formación, cursos, instructores, aprendices, matrículas y calificaciones.

- **Edad mínima de ingreso (14 años):** El **Acuerdo 009 de 2024** del Consejo Directivo Nacional del SENA (*Reglamento del Aprendiz SENA*) establece como requisito de ingreso a los programas de formación profesional integral una edad mínima de **catorce (14) años**, en concordancia con la misión de formación integral definida en la **Ley 119 de 1994 (Artículo 3)** y las disposiciones de protección al menor del **Código de la Infancia y la Adolescencia (Ley 1098 de 2006)**. Con base en este marco, el sistema valida que la fecha de nacimiento de los aprendices corresponda a una edad mínima de 14 años.

## Especificación y Validación de Campos

Las siguientes reglas se validan tanto en el frontend (`entities.js` / `app.js`) como en el backend (`Validator.php`) para garantizar datos coherentes dentro del contexto académico:

| Entidad | Campo | Mínimo / Máximo | Tipo / Formato | Por qué |
| :--- | :--- | :--- | :--- | :--- |
| **Programas** | `nombre` | `3 – 50` caracteres | Texto | Evita títulos vacíos o excesivamente largos que rompan la vista en tablas y tarjetas. |
| | `codigo` | `2 – 15` caracteres | Texto único (mayús.) | Longitud estándar para códigos institucionales (`ADSO`, `DSI`, `GRD`). |
| | `nivel` | Catálogo cerrado | `Técnico`, `Tecnólogo`, `Especialización`, `Curso Corto` | Corresponde a los niveles oficiales de formación del SENA. |
| | `duracion` | `1 – 120` meses | Entero | Cubre desde cursos cortos (1 mes) hasta programas extensos sin permitir cifras absurdas. |
| **Aprendices** | `documento` | `5 – 12` dígitos | Numérico único | Cubre TI, CC y CE en Colombia sin aceptar letras ni cadenas interminables. |
| | `nombres` / `apellidos` | `2 – 45` caracteres | Solo letras y espacios | Rango realista para nombres propios en español; impide números o textos basura. |
| | `correo` | Máx. `80` caracteres | Email válido único | Longitud promedio suficiente para correos institucionales o personales. |
| | `telefono` | `7 – 12` dígitos | Solo números | Cubre líneas fijas (7–10) y celulares (10–12) en Colombia. |
| | `fechaNacimiento` | `14 – 100` años (`hoy - 100a` a `hoy - 14a`) | Fecha `YYYY-MM-DD` | Acorde con la edad mínima de ingreso del SENA (**Acuerdo 009 de 2024**) y un tope vital realista. |
| | `ciudad` | `2 – 40` caracteres | Solo letras y espacios | Longitud suficiente para nombres de municipios y ciudades colombianas. |
| **Instructores** | `documento` | `5 – 12` dígitos | Numérico único | Estándar de identificación nacional. |
| | `nombres` / `apellidos` | `2 – 45` caracteres | Solo letras y espacios | Misma consistencia de nombres propios que en aprendices. |
| | `correo` | Máx. `80` caracteres | Email válido único | Evita duplicados y correos malformados. |
| | `especialidad` | `2 – 50` caracteres | Solo letras y espacios | Resume el área técnica del instructor con claridad. |
| **Cursos** | `nombre` | `3 – 45` caracteres | Texto | Mantiene nombres claros en tablas y tarjetas móviles. |
| | `descripcion` | `5 – 200` caracteres | Texto | Permite describir el objetivo del curso de forma concisa. |
| | `horas` | `1 – 5000` horas | Entero | Rango realista de intensidad horaria académica. |
| **Matrículas** | `fechaMatricula` | `2020-01-01` – `hoy` | Fecha `YYYY-MM-DD` | Evita fechas de siglos pasados o matrículas futuras inválidas. |
| **Calificaciones** | `nota` | `0.0 – 5.0` | Decimal | Escala de evaluación académica estándar en Colombia (`< 3.0` se resalta en rojo). |
| | `observacion` | `3 – 200` caracteres | Texto | Retroalimentación concreta del instructor. |
| | `fecha` | `2020-01-01` – `hoy` | Fecha `YYYY-MM-DD` | Impide registrar evaluaciones fuera de la vigencia del sistema o en el futuro. |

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
- **Túnel público (Cloudflare Tunnel temporal):** [https://weblogs-instant-milk-max.trycloudflare.com](https://weblogs-instant-milk-max.trycloudflare.com)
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
