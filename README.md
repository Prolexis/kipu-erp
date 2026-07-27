# kipu-erp

Sistema de gestión de inventario y ventas multi-sucursal para pymes peruanas, construido como proyecto full-stack (Next.js + Node/Express + PostgreSQL + Prisma), 100% dockerizado.

## Problema que resuelve

La mayoría de pymes en Perú (bodegas, ferreterías, distribuidoras) gestionan su inventario y ventas en Excel o cuadernos, sin control de stock en tiempo real ni trazabilidad entre sucursales. **kipu-erp** ofrece un sistema ligero que automatiza ese flujo: registro de ventas, control de stock por sucursal, alertas de reabastecimiento, auditoría de cambios y un dashboard con métricas clave.

## Funcionalidades (Fase 1 del roadmap)

- Autenticación con JWT y roles (`ADMIN`, `VENDEDOR`)
- CRUD de productos con categorías y precio
- Control de stock por sucursal (multi-almacén)
- Transferencias de stock entre sucursales
- Registro de ventas que descuenta stock automáticamente
- Dashboard con ventas del día, top de productos y alertas de stock bajo
- Auditoría de acciones (creación de productos, ventas, transferencias)

## Stack

| Capa | Tecnología |
|---|---|
| Frontend | Next.js 14, React, Tailwind CSS, Recharts |
| Backend | Node.js, Express, Prisma ORM |
| Base de datos | PostgreSQL 16 |
| Infraestructura | Docker + Docker Compose |
| Auth | JWT + bcrypt |
| Validación | Zod |

## Cómo correrlo localmente

Requisitos: Docker y Docker Compose instalados.

```bash
git clone https://github.com/tu-usuario/kipu-erp.git
cd kipu-erp
docker compose up --build
```

Esto levanta 3 servicios:
- `db` → PostgreSQL en el puerto `5432`
- `backend` → API Express en `http://localhost:4000`
- `frontend` → Next.js en `http://localhost:3000`

Al iniciar, el backend aplica el esquema de base de datos (`prisma db push`) y ejecuta un seed automático con datos de demo.

### Credenciales de prueba

| Rol | Email | Contraseña |
|---|---|---|
| Administrador | admin@kipu.pe | admin123 |
| Vendedor | vendedor@kipu.pe | vendedor123 |

Abre **http://localhost:3000** e inicia sesión con cualquiera de las dos cuentas.

## Estructura del proyecto

```
kipu-erp/
├── docker-compose.yml
├── backend/
│   ├── prisma/schema.prisma   # Modelo de datos
│   ├── prisma/seed.js         # Datos de demo
│   └── src/
│       ├── index.js           # Servidor Express
│       ├── middleware/auth.js # JWT + roles
│       └── routes/            # auth, products, sales, dashboard, meta
└── frontend/
    ├── pages/                 # login, dashboard, products, sales
    ├── components/Sidebar.js
    └── lib/api.js              # cliente HTTP con manejo de token
```

## Modelo de datos

`User` (roles) → `Branch` (sucursales) → `Product` + `Stock` (stock por sucursal) → `Sale` + `SaleItem` (ventas) → `AuditLog` (trazabilidad).

## Roadmap (próximas fases)

- [ ] Multi-tenant SaaS (aislamiento de datos por empresa)
- [ ] Arquitectura orientada a eventos con colas (Redis + BullMQ)
- [ ] Notificaciones en tiempo real (WebSockets)
- [ ] Integración con sandbox de facturación electrónica SUNAT
- [ ] Tests de integración + pipeline CI/CD
- [ ] PWA offline-first

## Licencia

MIT
