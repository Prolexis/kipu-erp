# Kipu ERP

> Sistema ERP multi-tenant de inventario y ventas para pymes peruanas.

[![CI/CD Pipeline](https://github.com/tu-usuario/kipu-erp/actions/workflows/ci.yml/badge.svg)](https://github.com/tu-usuario/kipu-erp/actions/workflows/ci.yml)

---

## 🛠️ Stack tecnológico

| Capa | Tecnología |
|---|---|
| **Frontend** | Next.js 14, React, Tailwind CSS, Recharts, Socket.io-client |
| **Backend** | Node.js, Express, Prisma ORM, BullMQ, ioredis |
| **Base de datos** | PostgreSQL 16 |
| **Cola de eventos** | Redis 7 |
| **Comprobantes** | XML UBL 2.1 (estándar SUNAT Perú) |
| **API Docs** | Swagger UI / OpenAPI 3.0 |
| **Testing** | Jest + Supertest (13 tests de integración) |
| **CI/CD** | GitHub Actions |
| **Infraestructura** | Docker + Docker Compose |
| **Auth** | JWT + bcrypt |
| **Validación** | Zod |

---

## 🚀 Cómo correr el proyecto completo

### Requisitos previos
- Docker y Docker Compose
- Node.js v20+ (opcional para desarrollo local sin Docker)

```bash
# 1. Clonar el repositorio
git clone https://github.com/tu-usuario/kipu-erp.git
cd kipu-erp

# 2. Levantar los 5 servicios dockerizados
docker compose up -d --build
```

### Servicios iniciados:

| Servicio | Nombre Contenedor | Puerto Host | Descripción |
|---|---|---|---|
| `db` | `kipu-db` | `5433:5432` | Base de datos PostgreSQL 16 |
| `redis` | `kipu-redis` | `6379:6379` | Broker de eventos y colas BullMQ |
| `backend` | `kipu-backend` | `4000:4000` | API REST Express + Socket.io |
| `worker` | `kipu-worker` | - | Procesador asíncrono BullMQ |
| `frontend` | `kipu-frontend` | `3001:3000` | Aplicación Next.js |

---

## 🔐 Cuentas de prueba (Seed Multi-tenant)

| Empresa | Plan | Rol | Email | Contraseña |
|---|---|---|---|---|
| **Empresa Alpha** | FREE (máx 2 sucursales) | ADMIN | `admin@alpha.pe` | `admin123` |
| **Empresa Alpha** | FREE | VENDEDOR | `vendedor@alpha.pe` | `vendedor123` |
| **Empresa Beta** | PRO (sucursales ilimitadas) | ADMIN | `admin@beta.pe` | `admin123` |
| **Empresa Beta** | PRO | VENDEDOR | `vendedor@beta.pe` | `vendedor123` |

> **Aislamiento total**: Las empresas Alpha y Beta están 100% aisladas mediante middleware Prisma `$extends`. Ninguna puede ver los datos de la otra.

---

## ⚡ Variables de Entorno

### Backend (`/backend/.env` o `docker-compose.yml`)
```env
DATABASE_URL=postgresql://kipu:kipu_secret@db:5432/kipu_erp?schema=public
JWT_SECRET=change_this_secret_in_production
PORT=4000
REDIS_URL=redis://redis:6379
```

### Worker (`docker-compose.yml`)
```env
DATABASE_URL=postgresql://kipu:kipu_secret@db:5432/kipu_erp?schema=public
JWT_SECRET=change_this_secret_in_production
REDIS_URL=redis://redis:6379
BACKEND_INTERNAL_URL=http://backend:4000
```

### Frontend (`/frontend/.env.local` o `docker-compose.yml`)
```env
NEXT_PUBLIC_API_URL=http://localhost:4000
```

---

## 📚 Documentación de API (Swagger / OpenAPI 3.0)

Accede a la documentación interactiva Swagger UI en:
👉 **`http://localhost:4000/api/docs`**

Spec en formato JSON: `http://localhost:4000/api/docs.json`

---

## 🧾 Comprobantes Electrónicos SUNAT (UBL 2.1)

Genera comprobantes en formato XML UBL 2.1 oficial SUNAT:

```bash
# Descargar Boleta de Venta (Tipo 03, Serie B001)
GET /api/comprobantes/{saleId}?tipo=boleta

# Descargar Factura Electrónica (Tipo 01, Serie F001)
GET /api/comprobantes/{saleId}?tipo=factura

# Auditar estructura UBL 2.1 (Verifica 14 nodos obligatorios SUNAT)
GET /api/comprobantes/{saleId}/validate
```

---

## 🧪 Pruebas de Integración

Ejecuta la suite de pruebas unitarias e integración:

```bash
cd backend
npm test
```

La suite valida:
- **`tests/auth.test.js`**: Registro de empresas (tenant onboarding), login JWT, manejo de duplicados.
- **`tests/products.test.js`**: CRUD, permisos por rol (ADMIN vs VENDEDOR) y aislamiento estricto por `tenantId`.
- **`tests/sales.test.js`**: Registro de ventas, verificación de stock, encolado BullMQ y datos tenant-scoped.

---

## 🗺️ Roadmap Final

| Fase | Estado | Descripción |
|---|---|---|
| **Fase 1** | ✅ | Auth JWT + Roles (ADMIN/VENDEDOR) + CRUD de productos + stock multi-sucursal |
| **Fase 2** | ✅ | Registro de ventas con descuento de stock + Dashboard con KPIs + Auditoría de acciones |
| **Fase 3** | ✅ | Arquitectura orientada a eventos (Redis + BullMQ + Socket.io en tiempo real) |
| **Fase 4** | ✅ | Multi-tenant SaaS (Tenant model, aislamiento automático vía Prisma `$extends`, planes FREE/PRO) |
| **Fase 5** | ✅ | Comprobantes SUNAT (XML UBL 2.1) + Swagger UI / OpenAPI 3.0 en `/api/docs` |
| **Fase 6** | ✅ | Pruebas de integración Jest/Supertest + Pipeline CI/CD GitHub Actions + Pulido general |

---

## ⚙️ Arquitectura del Sistema

```
                         ┌─────────────────────────┐
                         │   Frontend (Next.js)    │
                         └────────────┬────────────┘
                                      │ HTTP / WebSocket (Socket.io)
                                      ▼
                         ┌─────────────────────────┐
                         │  Backend API (Express)  │
                         └──────┬──────────┬───────┘
                                │          │
            ┌───────────────────┘          └──────────────────┐
            ▼                                                 ▼
┌───────────────────────┐                         ┌───────────────────────┐
│ Database (PostgreSQL) │                         │    Redis (BullMQ)     │
└───────────────────────┘                         └───────────┬───────────┘
                                                              │ Queue "ventas"
                                                              ▼
                                                  ┌───────────────────────┐
                                                  │     Worker Service    │
                                                  └───────────────────────┘
```
