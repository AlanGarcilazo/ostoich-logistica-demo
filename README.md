# Sistema Ostoich

Aplicación de logística para cotizar fletes en pesos argentinos, mantener la cartera de clientes y llevar la caja. La edición de portfolio usa empresas, tarifas y operaciones de ejemplo.

[Probar la demo en Netlify](https://ostoich-logistica-demo.netlify.app/) · [Ver las pruebas de integración](https://github.com/AlanGarcilazo/ostoich-logistica-demo/actions/workflows/test.yml)

![Panel de operaciones de Ostoich](docs/panel-general.png)

## Abrir la copia local

En Windows, con Node.js 24 instalado, abrí **Iniciar-Ostoich.cmd**. El lanzador abre el navegador y deja el servidor en la ventana de la terminal. También podés ejecutar el siguiente comando desde esta carpeta.

```sh
npm start
```

La dirección es **http://127.0.0.1:4317**. En la carpeta entregada se incluye el frontend compilado. La demo usa la API HTTP local y SQLite en `.local/ostoich.sqlite`. Los datos sobreviven al cierre de la aplicación. La primera ejecución carga seis clientes y doce cotizaciones ficticias. Para arrancar desde un clon que todavía no tiene el frontend compilado, ejecutá estos comandos.

```sh
npm --prefix frontend ci
npm run build:web
npm start
```

## Un recorrido de dos minutos

1. Abrí **Clientes** y creá una empresa. Desde su ficha, elegí **Cotizar para este cliente**.
2. Calculá un viaje de Buenos Aires a Rosario con carga general. Con los valores iniciales, los 300 km de referencia a $560 más $32.000 de cargo base dan **$200.000**.
3. Guardá la cotización. Desde el detalle se puede imprimir, aceptar o rechazar.
4. Aceptala y registrá el cobro. En **Caja y balances** vas a ver el ingreso y podés cargar un egreso. El selector de mes y el filtro por día sirven para conciliar la caja.
5. Cambiá el precio por kilómetro en **Tarifas**. Una cotización nueva usa la tarifa nueva. Al volver a abrir la anterior vas a ver el precio que se ofreció al cliente.

## React, NestJS, Prisma y PostgreSQL

El frontend está escrito en React y TypeScript con Vite. La API principal usa NestJS y Prisma. PostgreSQL guarda clientes, tarifas, cálculos, cotizaciones y movimientos. En Docker, Nginx sirve el frontend y reenvía `/api` a NestJS.

Con Docker Compose disponible, ejecutá este comando desde la raíz.

```sh
docker compose up --build -d
```

Abrí **http://127.0.0.1:4319**. Al iniciar, se aplican las migraciones y se cargan los ejemplos sobre una instalación nueva. La base usa el volumen `ostoich-data`. Para detener los servicios y conservar los datos, ejecutá `docker compose down`. El archivo `.env.example` documenta las variables de la instalación.

`GET /api/health` informa el motor de datos de la instancia. La instalación de Compose y la demo portable guardan sus datos por separado. Ambas usan las reglas de negocio de `core/` y la misma interfaz React.

### Desarrollo sin contenedores

Con PostgreSQL disponible, copiá `backend/.env.example` a `backend/.env` y ajustá `DATABASE_URL`. Luego ejecutá estos comandos.

```sh
npm --prefix backend install
npm --prefix backend run migrate
npm --prefix backend run build
npm --prefix backend start
```

En otra terminal ejecutá `npm --prefix frontend ci` y `npm --prefix frontend run dev`. Abrí la URL de Vite. El servidor de desarrollo envía `/api` al puerto 4318.

### Recorridos

Con la configuración inicial, el cotizador utiliza siete ciudades y corredores de referencia. Para los pares sin tramo directo, selecciona el camino de menor distancia dentro del catálogo. Los kilómetros y los tiempos son estimaciones de demostración.

Con una clave de la **Routes API de Google** en `GOOGLE_ROUTES_API_KEY` del servidor, el formulario admite direcciones libres. La API obtiene distancia y duración de Google y muestra un enlace de indicaciones en Google Maps. Un error del proveedor se informa al operador para que pueda reintentar. Las claves se configuran únicamente en el backend.

### Estructura

| Carpeta | Responsabilidad |
| --- | --- |
| `frontend/src` | Panel, clientes, historial, formularios, caja y tarifas |
| `core` | Cálculo del flete, ciclo de la cotización, cobros y reglas compartidas |
| `backend/src` | Controladores NestJS y repositorio Prisma |
| `backend/prisma` | Modelo relacional y migración inicial de PostgreSQL |
| `local` | Servidor HTTP y repositorio SQLite para el arranque portable |
| `tests` | Pruebas de negocio, persistencia, navegador y contrato con PostgreSQL |

## Decisiones que se pueden explicar en una entrevista

- **El precio ofrecido se conserva.** Al calcular un viaje, el servidor guarda el recorrido, el servicio, el cargo base y el precio por km. Al confirmar, la cotización referencia ese cálculo y copia el nombre comercial del cliente. Un cálculo se puede confirmar durante treinta minutos.
- **Los reintentos son seguros.** Cada cálculo puede originar una sola cotización. La aceptación y el rechazo compiten mediante una actualización condicionada al estado pendiente. Solo se cobra una cotización aceptada, por su importe original, una vez. Las restricciones únicas de base de datos respaldan esas reglas.
- **La cotización y la caja representan hechos distintos.** Aceptar la oferta registra la decisión comercial. Confirmar el cobro registra el ingreso efectivo. Los movimientos se agrupan por fecha operativa argentina y los importes se manejan en pesos enteros.

## Verificación

```sh
npm test
npm ci
npm run test:browser
```

Las pruebas de navegador requieren el frontend compilado y Chrome instalado. También se puede usar Edge configurando `OSTOICH_BROWSER_CHANNEL=msedge`. Cada ejecución usa datos de prueba aislados y verifica el recorrido completo de escritorio y el formulario móvil.

El workflow de GitHub Actions inicia la instalación completa con PostgreSQL y ejecuta `tests/postgres-smoke.mjs` contra NestJS. Para ejecutar ese mismo control localmente, reservá una instalación de pruebas, configurá `OSTOICH_TEST_URL` con su URL y ejecutá `node tests/postgres-smoke.mjs`.

## Demo pública en Netlify

La publicación usa React en Netlify, una API NestJS en Netlify Functions y PostgreSQL administrado por Neon. Los controladores y las reglas son los mismos que se ejecutan en Docker. Prisma vincula cada cliente, tarifa, cálculo, cotización y movimiento con un espacio de prueba. Las claves foráneas mantienen las relaciones dentro de ese espacio.

Cada navegador recibe una cookie segura y arranca con seis clientes y doce cotizaciones. La base guarda un hash del identificador de sesión. La sesión dura siete días y una tarea diaria elimina los espacios vencidos. Para probar, usá datos ficticios.

Para publicar una copia, importá el repositorio en Netlify con la raíz como directorio base y configurá `DATABASE_URL` como secreto del contexto de producción para una base PostgreSQL dedicada. El build aplica las migraciones. Las vistas previas sin esa variable ejecutan una copia SQLite por navegador en Netlify Blobs. Una escritura en una vista previa compara la versión guardada para proteger los cambios concurrentes. El catálogo de siete ciudades funciona sin configurar una clave de mapas.
