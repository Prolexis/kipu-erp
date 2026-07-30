/**
 * Configuración Swagger/OpenAPI 3.0 para Kipu ERP API.
 * Usa swagger-jsdoc para parsear anotaciones @openapi de los archivos de rutas
 * y genera la especificación OpenAPI completa.
 */

const swaggerJsdoc = require("swagger-jsdoc");

const options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Kipu ERP — API",
      version: "1.0.0",
      description: `
## Sistema ERP multi-tenant para pymes peruanas

Kipu ERP es una plataforma de inventario y ventas multi-sucursal con:
- **Multi-tenancy**: cada empresa (tenant) ve solo sus propios datos
- **Arquitectura orientada a eventos**: BullMQ + Redis para procesamiento asíncrono
- **Tiempo real**: Socket.io para actualizaciones del dashboard sin recarga
- **Comprobantes electrónicos**: generación de XML UBL 2.1 compatible con SUNAT Perú

### Autenticación
Todas las rutas protegidas requieren un token JWT en el header \`Authorization: Bearer <token>\`.
Obtén el token con \`POST /api/auth/login\`.

### Multi-tenancy
El sistema filtra automáticamente todos los datos por \`tenantId\` del usuario autenticado.
Un usuario de la Empresa A **nunca** puede ver datos de la Empresa B.

### Planes
- **FREE**: máximo 2 sucursales
- **PRO**: sucursales ilimitadas
      `.trim(),
      contact: {
        name: "Kipu ERP",
        url: "https://github.com/kipu-erp",
      },
      license: {
        name: "MIT",
      },
    },
    servers: [
      {
        url: "http://localhost:4000",
        description: "Desarrollo local (Docker)",
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description: "Token JWT obtenido en POST /api/auth/login",
        },
      },
      schemas: {
        // ── Auth ──────────────────────────────────────────────────────
        LoginRequest: {
          type: "object",
          required: ["email", "password"],
          properties: {
            email: { type: "string", format: "email", example: "admin@alpha.pe" },
            password: { type: "string", example: "admin123" },
          },
        },
        LoginResponse: {
          type: "object",
          properties: {
            token: { type: "string", description: "JWT válido por 8 horas" },
            user: {
              type: "object",
              properties: {
                id: { type: "integer" },
                name: { type: "string" },
                email: { type: "string" },
                role: { type: "string", enum: ["ADMIN", "VENDEDOR"] },
                tenantId: { type: "integer" },
                tenantPlan: { type: "string", enum: ["FREE", "PRO"] },
                tenantName: { type: "string" },
              },
            },
          },
        },
        RegisterTenantRequest: {
          type: "object",
          required: ["companyName", "adminName", "adminEmail", "adminPassword"],
          properties: {
            companyName: { type: "string", example: "Distribuidora Peruana SAC" },
            adminName: { type: "string", example: "Carlos Quispe" },
            adminEmail: { type: "string", format: "email", example: "admin@distpe.com" },
            adminPassword: { type: "string", minLength: 6, example: "segura123" },
            plan: { type: "string", enum: ["FREE", "PRO"], default: "FREE" },
          },
        },
        // ── Producto ──────────────────────────────────────────────────
        Product: {
          type: "object",
          properties: {
            id: { type: "integer" },
            name: { type: "string", example: "Arroz Costeño 5kg" },
            sku: { type: "string", example: "ARR-001" },
            price: { type: "number", example: 24.9 },
            lowStockAt: { type: "integer", example: 5 },
            category: {
              type: "object",
              properties: { id: { type: "integer" }, name: { type: "string" } },
            },
            stocks: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  branchId: { type: "integer" },
                  quantity: { type: "integer" },
                  branch: { type: "object", properties: { name: { type: "string" } } },
                },
              },
            },
          },
        },
        CreateProductRequest: {
          type: "object",
          required: ["name", "sku", "price", "branchId"],
          properties: {
            name: { type: "string", example: "Arroz Costeño 5kg" },
            sku: { type: "string", example: "ARR-001" },
            price: { type: "number", example: 24.9 },
            categoryId: { type: "integer", nullable: true },
            lowStockAt: { type: "integer", default: 5 },
            initialQuantity: { type: "integer", default: 0 },
            branchId: { type: "integer", example: 1 },
          },
        },
        // ── Venta ─────────────────────────────────────────────────────
        CreateSaleRequest: {
          type: "object",
          required: ["branchId", "items"],
          properties: {
            branchId: { type: "integer", example: 1 },
            items: {
              type: "array",
              minItems: 1,
              items: {
                type: "object",
                required: ["productId", "quantity"],
                properties: {
                  productId: { type: "integer", example: 1 },
                  quantity: { type: "integer", minimum: 1, example: 2 },
                },
              },
            },
          },
        },
        Sale: {
          type: "object",
          properties: {
            id: { type: "integer" },
            branchId: { type: "integer" },
            userId: { type: "integer" },
            total: { type: "number" },
            createdAt: { type: "string", format: "date-time" },
            branch: { type: "object", properties: { name: { type: "string" } } },
            user: { type: "object", properties: { name: { type: "string" } } },
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  productId: { type: "integer" },
                  quantity: { type: "integer" },
                  unitPrice: { type: "number" },
                  product: { type: "object", properties: { name: { type: "string" } } },
                },
              },
            },
          },
        },
        // ── Branch ────────────────────────────────────────────────────
        Branch: {
          type: "object",
          properties: {
            id: { type: "integer" },
            name: { type: "string", example: "Sucursal Centro" },
            address: { type: "string", example: "Av. Principal 123, Lima" },
            tenantId: { type: "integer" },
          },
        },
        // ── Error ─────────────────────────────────────────────────────
        Error: {
          type: "object",
          properties: {
            error: { type: "string", example: "Descripción del error" },
          },
        },
        PlanLimitError: {
          type: "object",
          properties: {
            error: { type: "string", example: "Plan FREE limitado a 2 sucursales" },
            planLimit: { type: "boolean", example: true },
            currentPlan: { type: "string", example: "FREE" },
          },
        },
      },
      responses: {
        Unauthorized: {
          description: "Token JWT faltante o inválido",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/Error" },
            },
          },
        },
        Forbidden: {
          description: "Sin permisos para esta acción",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/Error" },
            },
          },
        },
        NotFound: {
          description: "Recurso no encontrado",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/Error" },
            },
          },
        },
      },
    },
    security: [{ bearerAuth: [] }],
    tags: [
      { name: "Auth", description: "Autenticación y registro de empresas" },
      { name: "Productos", description: "CRUD de productos e inventario" },
      { name: "Ventas", description: "Registro de ventas y consulta de historial" },
      { name: "Sucursales", description: "Gestión de sucursales (límite por plan)" },
      { name: "Categorías", description: "Categorías de productos" },
      { name: "Dashboard", description: "Resumen ejecutivo y KPIs" },
      { name: "Auditoría", description: "Historial de acciones del sistema" },
      { name: "Comprobantes SUNAT", description: "Generación de XML UBL 2.1 para SUNAT Perú" },
    ],
  },
  apis: [
    "./src/routes/auth.js",
    "./src/routes/products.js",
    "./src/routes/sales.js",
    "./src/routes/meta.js",
    "./src/routes/dashboard.js",
    "./src/routes/comprobantes.js",
  ],
};

module.exports = swaggerJsdoc(options);
