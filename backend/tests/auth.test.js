const request = require("supertest");
const app = require("../src/app");
const prisma = require("../src/prisma");
const redis = require("../src/lib/redis");

describe("Auth Integration Tests (/api/auth)", () => {
  const testEmail = `test.admin.${Date.now()}@testcompany.com`;

  afterAll(async () => {
    // Cleanup created test user and tenant
    const user = await prisma.user.findUnique({ where: { email: testEmail } });
    if (user) {
      await prisma.user.delete({ where: { id: user.id } });
      await prisma.tenant.delete({ where: { id: user.tenantId } });
    }
    await redis.disconnect();
    await prisma.$disconnect();
  });

  describe("POST /api/auth/register-tenant", () => {
    it("debe registrar un nuevo tenant y usuario ADMIN en una sola transacción", async () => {
      const res = await request(app)
        .post("/api/auth/register-tenant")
        .send({
          companyName: "Empresa Test SAC",
          adminName: "Juan Perez",
          adminEmail: testEmail,
          adminPassword: "password123",
          plan: "FREE",
        });

      expect(res.statusCode).toBe(201);
      expect(res.body).toHaveProperty("tenantId");
      expect(res.body).toHaveProperty("plan", "FREE");
      expect(res.body.message).toContain("Empresa \"Empresa Test SAC\" registrada");
    });

    it("debe rechazar registro con correo duplicado (409 Conflict)", async () => {
      const res = await request(app)
        .post("/api/auth/register-tenant")
        .send({
          companyName: "Empresa Duplicada SAC",
          adminName: "Otro Admin",
          adminEmail: testEmail,
          adminPassword: "password123",
        });

      expect(res.statusCode).toBe(409);
      expect(res.body).toHaveProperty("error");
      expect(res.body.error).toContain("Ya existe una cuenta");
    });

    it("debe rechazar campos faltantes (400 Bad Request)", async () => {
      const res = await request(app)
        .post("/api/auth/register-tenant")
        .send({ companyName: "Incompleta" });

      expect(res.statusCode).toBe(400);
      expect(res.body).toHaveProperty("error");
    });
  });

  describe("POST /api/auth/login", () => {
    it("debe iniciar sesión correctamente y retornar token JWT con tenantId y plan", async () => {
      const res = await request(app)
        .post("/api/auth/login")
        .send({
          email: testEmail,
          password: "password123",
        });

      expect(res.statusCode).toBe(200);
      expect(res.body).toHaveProperty("token");
      expect(res.body.user).toHaveProperty("email", testEmail);
      expect(res.body.user).toHaveProperty("role", "ADMIN");
      expect(res.body.user).toHaveProperty("tenantId");
      expect(res.body.user).toHaveProperty("tenantPlan", "FREE");
    });

    it("debe rechazar credenciales incorrectas (401 Unauthorized)", async () => {
      const res = await request(app)
        .post("/api/auth/login")
        .send({
          email: testEmail,
          password: "incorrect_password",
        });

      expect(res.statusCode).toBe(401);
      expect(res.body).toHaveProperty("error", "Credenciales inválidas");
    });
  });
});
