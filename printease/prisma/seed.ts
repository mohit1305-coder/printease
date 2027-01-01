import { PrismaClient, RoleName, PricingUnit, ColorMode, PaperSize, PrintSide, OrderStatus, PaymentStatus, MessageDirection } from "@prisma/client";
import crypto from "crypto";
import { hashPassword } from "../src/lib/password";

const prisma = new PrismaClient();

async function seedShopCatalog(shopId: string) {
  const categories = [
    { slug: "printing", name: "Printing Services", description: "High-speed laser B&W, color, A4/A3 & bulk document printing", icon: "Printer", sortOrder: 1 },
    { slug: "photocopy", name: "Photocopy Services", description: "Crisp single & bulk photocopying and document scanning", icon: "Copy", sortOrder: 2 },
    { slug: "photo", name: "Photo Services", description: "Studio-grade passport photos, glossy prints & editing", icon: "Camera", sortOrder: 3 },
    { slug: "additional", name: "Additional Services", description: "Binding, lamination, academic projects & file conversions", icon: "Layers", sortOrder: 4 },
  ];

  const categoryMap: Record<string, string> = {};
  for (const cat of categories) {
    const record = await prisma.serviceCategory.upsert({
      where: { shopId_slug: { shopId, slug: cat.slug } },
      update: { name: cat.name, description: cat.description, icon: cat.icon, sortOrder: cat.sortOrder },
      create: { shopId, ...cat },
    });
    categoryMap[cat.slug] = record.id;
  }

  const services: Array<{
    categorySlug: string;
    code: string;
    name: string;
    description: string;
    pricingUnit: PricingUnit;
    basePrice: number;
    supportsColor: boolean;
    supportsPaper: boolean;
    supportsDouble: boolean;
    isAddon: boolean;
    sortOrder: number;
  }> = [
    // Printing Services
    { categorySlug: "printing", code: "BW_PRINT", name: "Black & White Printing", description: "Crisp monochrome laser printing on 75 GSM / 80 GSM paper", pricingUnit: "PER_PAGE", basePrice: 2, supportsColor: false, supportsPaper: true, supportsDouble: true, isAddon: false, sortOrder: 1 },
    { categorySlug: "printing", code: "COLOR_PRINT", name: "Color Printing", description: "Vibrant full-color laser printing for reports & charts", pricingUnit: "PER_PAGE", basePrice: 10, supportsColor: true, supportsPaper: true, supportsDouble: true, isAddon: false, sortOrder: 2 },
    { categorySlug: "printing", code: "A4_PRINT", name: "A4 Printing", description: "Standard A4 document printing (B&W or Color)", pricingUnit: "PER_PAGE", basePrice: 2, supportsColor: true, supportsPaper: false, supportsDouble: true, isAddon: false, sortOrder: 3 },
    { categorySlug: "printing", code: "A3_PRINT", name: "A3 Printing", description: "Large format A3 architectural sheets, posters & spreadsheets", pricingUnit: "PER_PAGE", basePrice: 20, supportsColor: true, supportsPaper: false, supportsDouble: true, isAddon: false, sortOrder: 4 },
    { categorySlug: "printing", code: "SINGLE_SIDED", name: "Single-Sided Printing", description: "One-sided print layout for clean presentations & submissions", pricingUnit: "PER_PAGE", basePrice: 2, supportsColor: true, supportsPaper: true, supportsDouble: false, isAddon: false, sortOrder: 5 },
    { categorySlug: "printing", code: "DOUBLE_SIDED", name: "Double-Sided Printing", description: "Eco-friendly duplex printing with discounted back-side rates", pricingUnit: "PER_PAGE", basePrice: 3.5, supportsColor: true, supportsPaper: true, supportsDouble: false, isAddon: false, sortOrder: 6 },
    { categorySlug: "printing", code: "BULK_PRINT", name: "Bulk Printing", description: "Volume-discounted printing for notes, coaching material & books", pricingUnit: "PER_PAGE", basePrice: 1.5, supportsColor: true, supportsPaper: true, supportsDouble: true, isAddon: false, sortOrder: 7 },
    { categorySlug: "printing", code: "PDF_PRINT", name: "PDF Printing", description: "Direct exact-layout PDF printing with auto page detection", pricingUnit: "PER_PAGE", basePrice: 2, supportsColor: true, supportsPaper: true, supportsDouble: true, isAddon: false, sortOrder: 8 },
    { categorySlug: "printing", code: "DOC_PRINT", name: "Document Printing", description: "DOC/DOCX office documents formatted and printed cleanly", pricingUnit: "PER_PAGE", basePrice: 2, supportsColor: true, supportsPaper: true, supportsDouble: true, isAddon: false, sortOrder: 9 },

    // Photocopy Services
    { categorySlug: "photocopy", code: "BW_PHOTOCOPY", name: "Black & White Photocopy", description: "High-contrast photocopy of notes, certificates & forms", pricingUnit: "PER_PAGE", basePrice: 1.5, supportsColor: false, supportsPaper: true, supportsDouble: true, isAddon: false, sortOrder: 10 },
    { categorySlug: "photocopy", code: "COLOR_PHOTOCOPY", name: "Color Photocopy", description: "True-tone color photocopy for IDs, brochures & certificates", pricingUnit: "PER_PAGE", basePrice: 10, supportsColor: true, supportsPaper: true, supportsDouble: true, isAddon: false, sortOrder: 11 },
    { categorySlug: "photocopy", code: "MULTI_COPIES", name: "Multiple Copies", description: "Collated multi-set copying for offices and classrooms", pricingUnit: "PER_PAGE", basePrice: 1.5, supportsColor: true, supportsPaper: true, supportsDouble: true, isAddon: false, sortOrder: 12 },
    { categorySlug: "photocopy", code: "DOC_SCAN_COPY", name: "Document Scanning", description: "High-resolution 600 DPI PDF/JPEG scanning", pricingUnit: "PER_PAGE", basePrice: 5, supportsColor: false, supportsPaper: false, supportsDouble: false, isAddon: true, sortOrder: 13 },

    // Photo Services
    { categorySlug: "photo", code: "PASSPORT_PHOTO", name: "Passport Size Photos", description: "Set of 8 studio-cut passport photos on glossy paper", pricingUnit: "PER_SET", basePrice: 30, supportsColor: false, supportsPaper: false, supportsDouble: false, isAddon: false, sortOrder: 14 },
    { categorySlug: "photo", code: "STAMP_PHOTO", name: "Stamp Size Photos", description: "Set of 12 stamp-size photos for exam & application forms", pricingUnit: "PER_SET", basePrice: 30, supportsColor: false, supportsPaper: false, supportsDouble: false, isAddon: false, sortOrder: 15 },
    { categorySlug: "photo", code: "ID_CARD_PHOTO", name: "ID Card Photos", description: "Official corporate/school ID portrait print & soft copy", pricingUnit: "PER_SET", basePrice: 40, supportsColor: false, supportsPaper: false, supportsDouble: false, isAddon: false, sortOrder: 16 },
    { categorySlug: "photo", code: "PHOTO_PRINT", name: "Photo Printing", description: "Glossy/Matte borderless photo prints (4x6 / A4)", pricingUnit: "PER_FILE", basePrice: 25, supportsColor: false, supportsPaper: true, supportsDouble: false, isAddon: false, sortOrder: 17 },
    { categorySlug: "photo", code: "PHOTO_RESIZE", name: "Photo Resizing", description: "Exact pixel & KB resizing for government/exam portals", pricingUnit: "PER_FILE", basePrice: 20, supportsColor: false, supportsPaper: false, supportsDouble: false, isAddon: true, sortOrder: 18 },
    { categorySlug: "photo", code: "BG_REMOVAL", name: "Background Removal", description: "Clean white/blue studio background replacement", pricingUnit: "PER_FILE", basePrice: 25, supportsColor: false, supportsPaper: false, supportsDouble: false, isAddon: true, sortOrder: 19 },
    { categorySlug: "photo", code: "PHOTO_EDIT", name: "Basic Photo Editing", description: "Color balance, brightness & blemish touch-up", pricingUnit: "PER_FILE", basePrice: 30, supportsColor: false, supportsPaper: false, supportsDouble: false, isAddon: true, sortOrder: 20 },

    // Additional Services
    { categorySlug: "additional", code: "RESUME_PRINT", name: "Resume Printing", description: "Executive 120 GSM ivory/matte paper resume print", pricingUnit: "PER_PAGE", basePrice: 15, supportsColor: true, supportsPaper: false, supportsDouble: false, isAddon: false, sortOrder: 21 },
    { categorySlug: "additional", code: "PROJECT_PRINT", name: "Project Printing", description: "College & thesis report printing with crisp formatting", pricingUnit: "PER_PAGE", basePrice: 3, supportsColor: true, supportsPaper: true, supportsDouble: true, isAddon: false, sortOrder: 22 },
    { categorySlug: "additional", code: "ASSIGNMENT_PRINT", name: "Assignment Printing", description: "Fast student assignment printing & stapling", pricingUnit: "PER_PAGE", basePrice: 2, supportsColor: true, supportsPaper: true, supportsDouble: true, isAddon: false, sortOrder: 23 },
    { categorySlug: "additional", code: "SPIRAL_BINDING", name: "Spiral Binding", description: "Durable plastic spiral binding with clear front & back cover", pricingUnit: "FLAT", basePrice: 40, supportsColor: false, supportsPaper: false, supportsDouble: false, isAddon: true, sortOrder: 24 },
    { categorySlug: "additional", code: "LAMINATION", name: "Lamination", description: "Hot thermal pouch lamination (A4/A3/ID size)", pricingUnit: "PER_FILE", basePrice: 25, supportsColor: false, supportsPaper: true, supportsDouble: false, isAddon: true, sortOrder: 25 },
    { categorySlug: "additional", code: "PDF_TO_IMG", name: "PDF to Image Conversion", description: "Export high-res PNG/JPG pages from PDF", pricingUnit: "PER_FILE", basePrice: 15, supportsColor: false, supportsPaper: false, supportsDouble: false, isAddon: true, sortOrder: 26 },
    { categorySlug: "additional", code: "IMG_TO_PDF", name: "Image to PDF Conversion", description: "Merge multiple photos/scans into an ordered PDF", pricingUnit: "PER_FILE", basePrice: 15, supportsColor: false, supportsPaper: false, supportsDouble: false, isAddon: true, sortOrder: 27 },
    { categorySlug: "additional", code: "FILE_COMPRESS", name: "File Compression", description: "Compress PDF/images under portal upload limits", pricingUnit: "PER_FILE", basePrice: 15, supportsColor: false, supportsPaper: false, supportsDouble: false, isAddon: true, sortOrder: 28 },
  ];

  const serviceMap: Record<string, string> = {};
  for (const svc of services) {
    const categoryId = categoryMap[svc.categorySlug];
    const record = await prisma.service.upsert({
      where: { shopId_code: { shopId, code: svc.code } },
      update: {
        categoryId,
        name: svc.name,
        description: svc.description,
        pricingUnit: svc.pricingUnit,
        basePrice: svc.basePrice,
        supportsColor: svc.supportsColor,
        supportsPaper: svc.supportsPaper,
        supportsDouble: svc.supportsDouble,
        isAddon: svc.isAddon,
        sortOrder: svc.sortOrder,
      },
      create: {
        shopId,
        categoryId,
        code: svc.code,
        name: svc.name,
        description: svc.description,
        pricingUnit: svc.pricingUnit,
        basePrice: svc.basePrice,
        supportsColor: svc.supportsColor,
        supportsPaper: svc.supportsPaper,
        supportsDouble: svc.supportsDouble,
        isAddon: svc.isAddon,
        sortOrder: svc.sortOrder,
      },
    });
    serviceMap[svc.code] = record.id;
  }

  // Seed default pricing rules if none exist for this shop
  const existingRules = await prisma.pricingRule.count({ where: { shopId } });
  if (existingRules === 0) {
    const rules: Array<{
      serviceCode: string;
      name: string;
      colorMode?: ColorMode;
      paperSize?: PaperSize;
      printSide?: PrintSide;
      minPages: number;
      maxPages?: number;
      unitPrice: number;
      doubleSideRate: number;
    }> = [
      { serviceCode: "BW_PRINT", name: "B&W A4 Standard (1-49 pages)", colorMode: "BW", paperSize: "A4", minPages: 1, maxPages: 49, unitPrice: 2, doubleSideRate: 1.75 },
      { serviceCode: "BW_PRINT", name: "B&W A4 Bulk (50+ pages)", colorMode: "BW", paperSize: "A4", minPages: 50, unitPrice: 1.5, doubleSideRate: 1.7 },
      { serviceCode: "BW_PRINT", name: "B&W A3 Print", colorMode: "BW", paperSize: "A3", minPages: 1, unitPrice: 10, doubleSideRate: 1.8 },
      { serviceCode: "COLOR_PRINT", name: "Color A4 Standard", colorMode: "COLOR", paperSize: "A4", minPages: 1, unitPrice: 10, doubleSideRate: 1.8 },
      { serviceCode: "COLOR_PRINT", name: "Color A3 Poster/Sheet", colorMode: "COLOR", paperSize: "A3", minPages: 1, unitPrice: 20, doubleSideRate: 1.85 },
      { serviceCode: "A4_PRINT", name: "A4 B&W Rate", colorMode: "BW", paperSize: "A4", minPages: 1, unitPrice: 2, doubleSideRate: 1.75 },
      { serviceCode: "A4_PRINT", name: "A4 Color Rate", colorMode: "COLOR", paperSize: "A4", minPages: 1, unitPrice: 10, doubleSideRate: 1.8 },
      { serviceCode: "A3_PRINT", name: "A3 B&W Rate", colorMode: "BW", paperSize: "A3", minPages: 1, unitPrice: 12, doubleSideRate: 1.8 },
      { serviceCode: "A3_PRINT", name: "A3 Color Rate", colorMode: "COLOR", paperSize: "A3", minPages: 1, unitPrice: 20, doubleSideRate: 1.85 },
      { serviceCode: "PDF_PRINT", name: "PDF B&W A4", colorMode: "BW", paperSize: "A4", minPages: 1, unitPrice: 2, doubleSideRate: 1.75 },
      { serviceCode: "PDF_PRINT", name: "PDF Color A4", colorMode: "COLOR", paperSize: "A4", minPages: 1, unitPrice: 10, doubleSideRate: 1.8 },
      { serviceCode: "PDF_PRINT", name: "PDF Color A3", colorMode: "COLOR", paperSize: "A3", minPages: 1, unitPrice: 20, doubleSideRate: 1.8 },
      { serviceCode: "DOC_PRINT", name: "Document B&W A4", colorMode: "BW", paperSize: "A4", minPages: 1, unitPrice: 2, doubleSideRate: 1.75 },
      { serviceCode: "DOC_PRINT", name: "Document Color A4", colorMode: "COLOR", paperSize: "A4", minPages: 1, unitPrice: 10, doubleSideRate: 1.8 },
      { serviceCode: "BULK_PRINT", name: "Bulk B&W A4 (50+ pages)", colorMode: "BW", paperSize: "A4", minPages: 1, unitPrice: 1.5, doubleSideRate: 1.7 },
      { serviceCode: "BULK_PRINT", name: "Bulk Color A4", colorMode: "COLOR", paperSize: "A4", minPages: 1, unitPrice: 8, doubleSideRate: 1.8 },
      { serviceCode: "PASSPORT_PHOTO", name: "Passport Photos (8 per set)", minPages: 1, unitPrice: 30, doubleSideRate: 1 },
      { serviceCode: "DOC_SCAN_COPY", name: "Document Scanning", minPages: 1, unitPrice: 5, doubleSideRate: 1 },
      { serviceCode: "LAMINATION", name: "Lamination A4", paperSize: "A4", minPages: 1, unitPrice: 25, doubleSideRate: 1 },
      { serviceCode: "LAMINATION", name: "Lamination A3", paperSize: "A3", minPages: 1, unitPrice: 50, doubleSideRate: 1 },
      { serviceCode: "SPIRAL_BINDING", name: "Spiral Binding", minPages: 1, unitPrice: 40, doubleSideRate: 1 },
    ];

    await prisma.pricingRule.createMany({
      data: rules
        .filter((r) => serviceMap[r.serviceCode])
        .map((r) => ({
          shopId,
          serviceId: serviceMap[r.serviceCode],
          name: r.name,
          colorMode: r.colorMode ?? null,
          paperSize: r.paperSize ?? null,
          printSide: r.printSide ?? null,
          minPages: r.minPages,
          maxPages: r.maxPages ?? null,
          unitPrice: r.unitPrice,
          doubleSideRate: r.doubleSideRate,
          isActive: true,
        })),
    });
  }

  return serviceMap;
}

async function main() {
  console.log("Seeding PrintEase database...");

  // 1. Roles
  const roleDefs: Array<{ name: RoleName; description: string; permissions: string[] }> = [
    { name: "CUSTOMER", description: "Customer ordering & tracking", permissions: ["orders:create", "orders:read_own", "orders:cancel_unpaid"] },
    { name: "STAFF", description: "Shop operator handling printing & pickup", permissions: ["orders:read_shop", "orders:update_queue", "pickup:verify", "pickup:deliver", "files:download"] },
    { name: "ADMIN", description: "Shop owner with full shop control", permissions: ["*"] },
    { name: "SUPER_ADMIN", description: "Platform administrator", permissions: ["*"] },
  ];

  const roles: Record<RoleName, string> = {} as Record<RoleName, string>;
  for (const r of roleDefs) {
    const role = await prisma.role.upsert({
      where: { name: r.name },
      update: { description: r.description, permissions: r.permissions },
      create: { name: r.name, description: r.description, permissions: r.permissions },
    });
    roles[r.name] = role.id;
  }

  // 2. Shops (Multi-shop ready)
  const mainShop = await prisma.shop.upsert({
    where: { slug: "printease-studio" },
    update: {},
    create: {
      slug: "printease-studio",
      name: "PrintEase Smart Studio & Digital Press",
      tagline: "Instant WhatsApp-to-Print Pickup Counter",
      description: "High-speed digital printing, studio passport photography, binding, lamination, and document services without queues.",
      address: "Shop 14, Ground Floor, Tech Plaza, MG Road",
      city: "Bengaluru",
      phone: "+91 98765 43210",
      whatsappNumber: "919876543210",
      ownerWhatsappNumber: "919876543210",
      email: "hello@printease.in",
      gstNumber: "29AABCP1234F1Z5",
      taxRatePercent: 0,
      currency: "INR",
      primaryColor: "#2563eb",
      accentColor: "#7c3aed",
      operatingHours: "Mon-Sat: 8:30 AM - 9:30 PM | Sun: 10:00 AM - 6:00 PM",
      whatsappWelcomeText: "Hello! Welcome to PrintEase Smart Studio.\n\nYou can upload your documents, select printing services, and pay online using the secure link below.",
    },
  });

  const secondShop = await prisma.shop.upsert({
    where: { slug: "abc-studio" },
    update: {},
    create: {
      slug: "abc-studio",
      name: "ABC Photo Studio & Xerox Hub",
      tagline: "Campus Printing & Studio Portraits",
      description: "Serving students and professionals with fast project bindings, passport photos, and color prints.",
      address: "22 University Road, Near Gate 2",
      city: "Pune",
      phone: "+91 98220 11223",
      whatsappNumber: "919822011223",
      ownerWhatsappNumber: "919822011223",
      email: "contact@abcstudio.in",
      taxRatePercent: 5,
      currency: "INR",
      primaryColor: "#2563eb",
      accentColor: "#7c3aed",
      operatingHours: "Mon-Sun: 8:00 AM - 10:00 PM",
    },
  });

  // 3. Seed catalogs for both shops
  const mainServices = await seedShopCatalog(mainShop.id);
  await seedShopCatalog(secondShop.id);

  // 4. Users & Employees
  const adminUser = await prisma.user.upsert({
    where: { email: "admin@printease.in" },
    update: { name: "Rajesh Sharma", roleId: roles.ADMIN, shopId: mainShop.id },
    create: {
      email: "admin@printease.in",
      mobile: "919876543210",
      name: "Rajesh Sharma",
      passwordHash: hashPassword("Admin@123"),
      roleId: roles.ADMIN,
      shopId: mainShop.id,
    },
  });

  await prisma.employee.upsert({
    where: { userId: adminUser.id },
    update: {},
    create: {
      shopId: mainShop.id,
      userId: adminUser.id,
      employeeCode: "EMP-001",
      designation: "Shop Owner",
      phone: "919876543210",
    },
  });

  const staffUser = await prisma.user.upsert({
    where: { email: "staff@printease.in" },
    update: { name: "Ananya Verma", roleId: roles.STAFF, shopId: mainShop.id },
    create: {
      email: "staff@printease.in",
      mobile: "919876500001",
      name: "Ananya Verma",
      passwordHash: hashPassword("Staff@123"),
      roleId: roles.STAFF,
      shopId: mainShop.id,
    },
  });

  const staffEmp = await prisma.employee.upsert({
    where: { userId: staffUser.id },
    update: {},
    create: {
      shopId: mainShop.id,
      userId: staffUser.id,
      employeeCode: "EMP-002",
      designation: "Senior Print Operator",
      phone: "919876500001",
    },
  });

  await prisma.user.upsert({
    where: { email: "abc-admin@printease.in" },
    update: { name: "Vikram Joshi", roleId: roles.ADMIN, shopId: secondShop.id },
    create: {
      email: "abc-admin@printease.in",
      mobile: "919822011223",
      name: "Vikram Joshi",
      passwordHash: hashPassword("Admin@123"),
      roleId: roles.ADMIN,
      shopId: secondShop.id,
    },
  });

  // 5. Demo Customers & Orders
  const existingOrders = await prisma.order.count({ where: { shopId: mainShop.id } });
  if (existingOrders === 0) {
    const cust1 = await prisma.customer.create({
      data: {
        shopId: mainShop.id,
        name: "Aarav Mehta",
        mobile: "919900112233",
        email: "aarav@example.com",
        isVerified: true,
        lastOrderAt: new Date(),
      },
    });

    const cust2 = await prisma.customer.create({
      data: {
        shopId: mainShop.id,
        name: "Priya Nair",
        mobile: "919900445566",
        email: "priya@example.com",
        isVerified: true,
        lastOrderAt: new Date(),
      },
    });

    await prisma.tokenSequence.upsert({
      where: { shopId_year: { shopId: mainShop.id, year: 2026 } },
      update: { lastValue: 103 },
      create: { shopId: mainShop.id, year: 2026, lastValue: 103 },
    });

    const demoOrders: Array<{
      orderNumber: string;
      customerId: string;
      customerName: string;
      customerMobile: string;
      status: OrderStatus;
      tokenCode: string;
      serviceCode: string;
      serviceName: string;
      colorMode: ColorMode;
      paperSize: PaperSize;
      printSide: PrintSide;
      pages: number;
      copies: number;
      unitPrice: number;
      totalAmount: number;
      method: string;
      daysAgo: number;
    }> = [
      {
        orderNumber: "ORD-2026-1001",
        customerId: cust1.id,
        customerName: cust1.name,
        customerMobile: cust1.mobile,
        status: "READY_FOR_PICKUP",
        tokenCode: "PE-2026-000101",
        serviceCode: "BW_PRINT",
        serviceName: "Black & White Printing",
        colorMode: "BW",
        paperSize: "A4",
        printSide: "SINGLE",
        pages: 75,
        copies: 1,
        unitPrice: 2,
        totalAmount: 150,
        method: "UPI",
        daysAgo: 0,
      },
      {
        orderNumber: "ORD-2026-1002",
        customerId: cust2.id,
        customerName: cust2.name,
        customerMobile: cust2.mobile,
        status: "PRINTING",
        tokenCode: "PE-2026-000102",
        serviceCode: "COLOR_PRINT",
        serviceName: "Color Printing",
        colorMode: "COLOR",
        paperSize: "A4",
        printSide: "SINGLE",
        pages: 24,
        copies: 2,
        unitPrice: 10,
        totalAmount: 480,
        method: "UPI",
        daysAgo: 0,
      },
      {
        orderNumber: "ORD-2026-1003",
        customerId: cust1.id,
        customerName: cust1.name,
        customerMobile: cust1.mobile,
        status: "DELIVERED",
        tokenCode: "PE-2026-000103",
        serviceCode: "PASSPORT_PHOTO",
        serviceName: "Passport Size Photos",
        colorMode: "COLOR",
        paperSize: "PASSPORT",
        printSide: "SINGLE",
        pages: 1,
        copies: 2,
        unitPrice: 30,
        totalAmount: 60,
        method: "CARD",
        daysAgo: 2,
      },
    ];

    for (const d of demoOrders) {
      const createdAt = new Date(Date.now() - d.daysAgo * 86400_000);
      const order = await prisma.order.create({
        data: {
          orderNumber: d.orderNumber,
          shopId: mainShop.id,
          customerId: d.customerId,
          assignedStaffId: staffEmp.id,
          status: d.status,
          customerName: d.customerName,
          customerMobile: d.customerMobile,
          totalPages: d.pages,
          totalCopies: d.copies,
          subtotalAmount: d.totalAmount,
          taxAmount: 0,
          totalAmount: d.totalAmount,
          createdAt,
          items: {
            create: {
              serviceId: mainServices[d.serviceCode],
              serviceName: d.serviceName,
              fileName: `${d.orderNumber.toLowerCase()}-document.pdf`,
              colorMode: d.colorMode,
              paperSize: d.paperSize,
              printSide: d.printSide,
              pages: d.pages,
              copies: d.copies,
              unitPrice: d.unitPrice,
              lineTotal: d.totalAmount,
            },
          },
          payments: {
            create: {
              provider: "RAZORPAY",
              razorpayOrderId: `order_demo_${d.tokenCode}`,
              razorpayPaymentId: `pay_demo_${d.tokenCode}`,
              idempotencyKey: `idem_${d.tokenCode}`,
              amount: d.totalAmount,
              method: d.method,
              status: PaymentStatus.CAPTURED,
              verifiedAt: createdAt,
            },
          },
          token: {
            create: {
              tokenCode: d.tokenCode,
              qrReference: crypto.createHash("sha256").update(`demo:${d.tokenCode}`).digest("hex").slice(0, 24),
              isRedeemed: d.status === "DELIVERED",
              redeemedAt: d.status === "DELIVERED" ? createdAt : null,
            },
          },
          statusHistory: {
            createMany: {
              data: [
                { fromStatus: null, toStatus: "PENDING_PAYMENT", note: "Order created", createdAt },
                { fromStatus: "PENDING_PAYMENT", toStatus: "PAID", note: "Payment verified via Razorpay", createdAt },
                ...(d.status === "DELIVERED"
                  ? [
                      { fromStatus: "PAID" as OrderStatus, toStatus: "READY_FOR_PICKUP" as OrderStatus, note: "Ready at counter", createdAt },
                      { fromStatus: "READY_FOR_PICKUP" as OrderStatus, toStatus: "DELIVERED" as OrderStatus, note: "Handed over at shop counter", createdAt },
                    ]
                  : [{ fromStatus: "PAID" as OrderStatus, toStatus: d.status, note: `Moved to ${d.status}`, createdAt }]),
              ],
            },
          },
        },
      });

      if (d.status === "DELIVERED") {
        await prisma.pickupRecord.create({
          data: {
            orderId: order.id,
            employeeId: staffEmp.id,
            tokenCode: d.tokenCode,
            verifiedVia: "QR_SCAN",
            notes: "Verified at counter",
            deliveredAt: createdAt,
          },
        });
      }
    }

    // Demo WhatsApp messages
    await prisma.whatsAppMessage.createMany({
      data: [
        {
          shopId: mainShop.id,
          waMessageId: "wamid.demo.inbound.1",
          direction: MessageDirection.INBOUND,
          fromNumber: "919900112233",
          toNumber: mainShop.whatsappNumber,
          body: "Hi",
          status: "RECEIVED",
          provider: "MOCK",
        },
        {
          shopId: mainShop.id,
          waMessageId: "wamid.demo.outbound.1",
          direction: MessageDirection.OUTBOUND,
          fromNumber: mainShop.whatsappNumber,
          toNumber: "919900112233",
          templateName: "welcome_order_link",
          body: "Hello! Welcome to PrintEase.\n\nYou can upload your documents, select printing services, and pay online using the secure link below.\n\nStart your order:\nhttp://localhost:3000/shop/printease-studio?session=demo-session-101\n\nThank you!",
          status: "SENT",
          provider: "MOCK",
        },
      ],
    });
  }

  console.log("Seed complete!");
  console.log("Demo Admin: admin@printease.in / Admin@123");
  console.log("Demo Staff: staff@printease.in / Staff@123");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
