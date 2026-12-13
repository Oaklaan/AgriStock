// prisma/seed.ts
import { PrismaClient, UserRole, TransactionType, OrderType, OrderStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding agricultural inventory database...');

  // ── Warehouse ──────────────────────────────────────
  const warehouse = await prisma.warehouse.upsert({
    where: { id: 'wh-main-001' },
    update: {},
    create: {
      id: 'wh-main-001',
      name: 'Main Distribution Centre',
      location: 'Pune, Maharashtra',
    },
  });

  // ── Admin User ─────────────────────────────────────
  const passwordHash = await bcrypt.hash('Admin@1234', 12);
  await prisma.user.upsert({
    where: { email: 'admin@agri.local' },
    update: {},
    create: {
      email: 'admin@agri.local',
      passwordHash,
      name: 'Admin User',
      role: UserRole.ADMIN,
      warehouseId: warehouse.id,
    },
  });

  await prisma.user.upsert({
    where: { email: 'warehouse@agri.local' },
    update: {},
    create: {
      email: 'warehouse@agri.local',
      passwordHash: await bcrypt.hash('Warehouse@1234', 12),
      name: 'Warehouse Staff',
      role: UserRole.WAREHOUSE,
      warehouseId: warehouse.id,
    },
  });

  // ── Categories ─────────────────────────────────────
  const categories = await Promise.all([
    prisma.category.upsert({ where: { name: 'Irrigation' }, update: {}, create: { name: 'Irrigation', description: 'Pipes, drip systems, sprinklers' } }),
    prisma.category.upsert({ where: { name: 'Fertilizers & Chemicals' }, update: {}, create: { name: 'Fertilizers & Chemicals', description: 'NPK, pesticides, herbicides' } }),
    prisma.category.upsert({ where: { name: 'Power Equipment' }, update: {}, create: { name: 'Power Equipment', description: 'Tractors, pumps, generators' } }),
    prisma.category.upsert({ where: { name: 'Hand Tools' }, update: {}, create: { name: 'Hand Tools', description: 'Spades, rakes, pruners' } }),
    prisma.category.upsert({ where: { name: 'Seeds & Planting' }, update: {}, create: { name: 'Seeds & Planting', description: 'Seeds, seedling trays, grow bags' } }),
  ]);

  // ── Suppliers ──────────────────────────────────────
  const supplier = await prisma.supplier.upsert({
    where: { id: 'sup-agro-001' },
    update: {},
    create: {
      id: 'sup-agro-001',
      name: 'AgroSupplies India Pvt Ltd',
      contactEmail: 'orders@agrosupplies.in',
      contactPhone: '+91-20-12345678',
      address: 'MIDC, Pune',
    },
  });

  // ── Products ───────────────────────────────────────
  const productData = [
    { sku: 'IRR-PIPE-20MM', name: 'PVC Irrigation Pipe 20mm', category: 'Irrigation', qty: 450, reorder: 100, cost: 45.00, sell: 65.00, unit: 'meters' },
    { sku: 'IRR-DRIP-200M', name: 'Drip Tape 200m Roll', category: 'Irrigation', qty: 32, reorder: 20, cost: 850.00, sell: 1100.00, unit: 'rolls' },
    { sku: 'IRR-SPRINK-360', name: 'Micro Sprinkler 360°', category: 'Irrigation', qty: 8, reorder: 50, cost: 25.00, sell: 40.00, unit: 'pcs' },
    { sku: 'IRR-NOZZLE-FLAT', name: 'Flat Fan Spray Nozzle', category: 'Irrigation', qty: 0, reorder: 40, cost: 18.00, sell: 30.00, unit: 'pcs' },
    { sku: 'FRT-NPK-50KG', name: 'NPK Fertilizer 50kg Bag', category: 'Fertilizers & Chemicals', qty: 120, reorder: 30, cost: 1200.00, sell: 1500.00, unit: 'bags' },
    { sku: 'FRT-UREA-50KG', name: 'Urea 50kg Bag', category: 'Fertilizers & Chemicals', qty: 85, reorder: 25, cost: 900.00, sell: 1100.00, unit: 'bags' },
    { sku: 'CHM-PEST-1L', name: 'Broad Spectrum Pesticide 1L', category: 'Fertilizers & Chemicals', qty: 14, reorder: 20, cost: 280.00, sell: 380.00, unit: 'liters' },
    { sku: 'PWR-PUMP-1HP', name: 'Submersible Pump 1HP', category: 'Power Equipment', qty: 7, reorder: 5, cost: 4500.00, sell: 6200.00, unit: 'pcs' },
    { sku: 'PWR-OIL-5L', name: 'Tractor Engine Oil 5L', category: 'Power Equipment', qty: 4, reorder: 15, cost: 650.00, sell: 850.00, unit: 'cans' },
    { sku: 'TL-SPADE-HD', name: 'Heavy Duty Spade', category: 'Hand Tools', qty: 65, reorder: 20, cost: 320.00, sell: 480.00, unit: 'pcs' },
    { sku: 'TL-PRUNER-8IN', name: 'Bypass Pruner 8 inch', category: 'Hand Tools', qty: 42, reorder: 15, cost: 180.00, sell: 260.00, unit: 'pcs' },
    { sku: 'SED-TOMATO-50G', name: 'Hybrid Tomato Seeds 50g', category: 'Seeds & Planting', qty: 200, reorder: 50, cost: 120.00, sell: 180.00, unit: 'packets' },
  ];

  for (const p of productData) {
    const cat = categories.find(c => c.name === p.category)!;
    await prisma.product.upsert({
      where: { sku: p.sku },
      update: {},
      create: {
        sku: p.sku,
        name: p.name,
        categoryId: cat.id,
        supplierId: supplier.id,
        warehouseId: warehouse.id,
        unitOfMeasure: p.unit,
        qtyOnHand: p.qty,
        reorderPoint: p.reorder,
        reorderQty: p.reorder * 2,
        unitCost: p.cost,
        sellingPrice: p.sell,
      },
    });
  }

  console.log('✅ Seed complete — 12 products, 2 users, 5 categories');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
