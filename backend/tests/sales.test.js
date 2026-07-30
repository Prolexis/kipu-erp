const request = require("supertest");
const app = require("../src/app");
const prisma = require("../src/prisma");
const redis = require("../src/lib/redis");

describe("Sales Integration Tests (/api/sales)", () => {
  let alphaToken, betaToken;
  let alphaBranchId, alphaProductId;

  beforeAll(async () => {
    // Obtain token for Alpha Admin
    const resAlpha = await request(app)
      .post("/api/auth/login")
      .send({ email: "admin@alpha.pe", password: "admin123" });
    alphaToken = resAlpha.body.token;
    alphaBranchId = resAlpha.body.user.branchId;

    // Get an existing Alpha product
    const prods = await request(app)
      .get("/api/products")
      .set("Authorization", `Bearer ${alphaToken}`);
    alphaProductId = prods.body[0].id;

    // Obtain token for Beta Admin
    const resBeta = await request(app)
      .post("/api/auth/login")
      .send({ email: "admin@beta.pe", password: "admin123" });
    betaToken = resBeta.body.token;
  });

  afterAll(async () => {
    await redis.disconnect();
    await prisma.$disconnect();
  });

  describe("POST /api/sales", () => {
    it("debe registrar una venta exitosamente cuando hay stock suficiente", async () => {
      const res = await request(app)
        .post("/api/sales")
        .set("Authorization", `Bearer ${alphaToken}`)
        .send({
          branchId: alphaBranchId,
          items: [{ productId: alphaProductId, quantity: 1 }],
        });

      expect(res.statusCode).toBe(201);
      expect(res.body).toHaveProperty("id");
      expect(res.body).toHaveProperty("total");
      expect(res.body.branchId).toBe(alphaBranchId);
    });

    it("debe rechazar la venta si la cantidad excede el stock disponible (400 Bad Request)", async () => {
      const res = await request(app)
        .post("/api/sales")
        .set("Authorization", `Bearer ${alphaToken}`)
        .send({
          branchId: alphaBranchId,
          items: [{ productId: alphaProductId, quantity: 999999 }],
        });

      expect(res.statusCode).toBe(400);
      expect(res.body).toHaveProperty("error");
      expect(res.body.error).toContain("Stock insuficiente");
    });
  });

  describe("GET /api/sales", () => {
    it("debe retornar ventas aisladas por tenant (Beta no ve ventas de Alpha)", async () => {
      const resAlpha = await request(app)
        .get("/api/sales")
        .set("Authorization", `Bearer ${alphaToken}`);

      const resBeta = await request(app)
        .get("/api/sales")
        .set("Authorization", `Bearer ${betaToken}`);

      expect(resAlpha.statusCode).toBe(200);
      expect(resBeta.statusCode).toBe(200);

      // Extract sale IDs
      const alphaSaleIds = resAlpha.body.map((s) => s.id);
      const betaSaleIds = resBeta.body.map((s) => s.id);

      const intersection = alphaSaleIds.filter((id) => betaSaleIds.includes(id));
      expect(intersection).toEqual([]);
    });
  });
});
