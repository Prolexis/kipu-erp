const request = require("supertest");
const app = require("../src/app");
const prisma = require("../src/prisma");
const redis = require("../src/lib/redis");

describe("Products Integration Tests & Multi-Tenant Isolation (/api/products)", () => {
  let alphaToken, betaToken, vendedorAlphaToken;
  let alphaBranchId, betaBranchId;
  let createdProductId;

  beforeAll(async () => {
    // Obtain tokens for Alpha Admin (FREE) and Beta Admin (PRO) from seeded database
    const resAlpha = await request(app)
      .post("/api/auth/login")
      .send({ email: "admin@alpha.pe", password: "admin123" });
    alphaToken = resAlpha.body.token;
    alphaBranchId = resAlpha.body.user.branchId;

    const resVendedor = await request(app)
      .post("/api/auth/login")
      .send({ email: "vendedor@alpha.pe", password: "vendedor123" });
    vendedorAlphaToken = resVendedor.body.token;

    const resBeta = await request(app)
      .post("/api/auth/login")
      .send({ email: "admin@beta.pe", password: "admin123" });
    betaToken = resBeta.body.token;
    betaBranchId = resBeta.body.user.branchId;
  });

  afterAll(async () => {
    if (createdProductId) {
      await prisma.stock.deleteMany({ where: { productId: createdProductId } });
      await prisma.product.deleteMany({ where: { id: createdProductId } });
    }
    await redis.disconnect();
    await prisma.$disconnect();
  });

  describe("GET /api/products", () => {
    it("debe rechazar solicitudes no autenticadas (401 Unauthorized)", async () => {
      const res = await request(app).get("/api/products");
      expect(res.statusCode).toBe(401);
    });

    it("debe retornar productos pertenecientes al tenant Alpha", async () => {
      const res = await request(app)
        .get("/api/products")
        .set("Authorization", `Bearer ${alphaToken}`);

      expect(res.statusCode).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThan(0);

      // Verify no Beta product is present in Alpha's response
      const hasBetaProduct = res.body.some((p) => p.name.includes("Laptop Pro"));
      expect(hasBetaProduct).toBe(false);
    });

    it("debe garantizar aislamiento: Beta no ve productos de Alpha", async () => {
      const resAlpha = await request(app)
        .get("/api/products")
        .set("Authorization", `Bearer ${alphaToken}`);

      const resBeta = await request(app)
        .get("/api/products")
        .set("Authorization", `Bearer ${betaToken}`);

      const alphaSkus = resAlpha.body.map((p) => p.sku);
      const betaSkus = resBeta.body.map((p) => p.sku);

      // Verify SKU sets are completely disjoint
      const overlap = alphaSkus.filter((sku) => betaSkus.includes(sku));
      expect(overlap).toEqual([]);
    });
  });

  describe("POST /api/products", () => {
    it("debe permitir crear producto a rol ADMIN", async () => {
      const testSku = `TEST-PROD-${Date.now()}`;
      const res = await request(app)
        .post("/api/products")
        .set("Authorization", `Bearer ${alphaToken}`)
        .send({
          name: "Producto Test Jest",
          sku: testSku,
          price: 15.5,
          branchId: alphaBranchId,
          initialQuantity: 20,
        });

      expect(res.statusCode).toBe(201);
      expect(res.body).toHaveProperty("id");
      expect(res.body).toHaveProperty("sku", testSku);
      createdProductId = res.body.id;
    });

    it("debe denegar creación de producto a rol VENDEDOR (403 Forbidden)", async () => {
      const res = await request(app)
        .post("/api/products")
        .set("Authorization", `Bearer ${vendedorAlphaToken}`)
        .send({
          name: "Producto No Autorizado",
          sku: "NO-AUTH-001",
          price: 99.9,
          branchId: alphaBranchId,
        });

      expect(res.statusCode).toBe(403);
    });
  });
});
