import { describe, expect, it } from "vitest";
import { calculateOrderPricing, PricingRuleConfig, ServiceConfig } from "../src/lib/pricing";

const services: ServiceConfig[] = [
  { id: "svc-bw", code: "BW_PRINT", name: "Black & White Printing", pricingUnit: "PER_PAGE", basePrice: 2, isAddon: false },
  { id: "svc-color", code: "COLOR_PRINT", name: "Color Printing", pricingUnit: "PER_PAGE", basePrice: 10, isAddon: false },
  { id: "svc-passport", code: "PASSPORT_PHOTO", name: "Passport Size Photos", pricingUnit: "PER_SET", basePrice: 30, isAddon: false },
  { id: "svc-bind", code: "SPIRAL_BINDING", name: "Spiral Binding", pricingUnit: "FLAT", basePrice: 40, isAddon: true },
];

const rules: PricingRuleConfig[] = [
  { id: "r1", serviceId: "svc-bw", name: "B&W A4 Standard", colorMode: "BW", paperSize: "A4", printSide: null, minPages: 1, maxPages: 49, unitPrice: 2, doubleSideRate: 1.75, isActive: true },
  { id: "r2", serviceId: "svc-bw", name: "B&W A4 Bulk (50+)", colorMode: "BW", paperSize: "A4", printSide: null, minPages: 50, maxPages: null, unitPrice: 1.5, doubleSideRate: 1.7, isActive: true },
  { id: "r3", serviceId: "svc-color", name: "Color A3", colorMode: "COLOR", paperSize: "A3", printSide: null, minPages: 1, maxPages: null, unitPrice: 20, doubleSideRate: 1.85, isActive: true },
];

describe("Dynamic Pricing Engine", () => {
  it("calculates 100 B&W A4 pages with bulk tier and no tax", () => {
    const res = calculateOrderPricing(
      services,
      rules,
      [{ serviceId: "svc-bw", colorMode: "BW", paperSize: "A4", printSide: "SINGLE", pages: 100, copies: 1 }],
      0
    );
    expect(res.subtotalAmount).toBe(150);
    expect(res.totalAmount).toBe(150);
    expect(res.items[0].matchedRuleName).toBe("B&W A4 Bulk (50+)");
  });

  it("calculates standard B&W A4 single-sided + spiral binding add-on + 5% GST", () => {
    const res = calculateOrderPricing(
      services,
      rules,
      [{ serviceId: "svc-bw", colorMode: "BW", paperSize: "A4", printSide: "SINGLE", pages: 20, copies: 1, addonIds: ["svc-bind"] }],
      5
    );
    // 20 * 2 = 40 + 40 binding = 80; 5% tax = 4; total = 84
    expect(res.subtotalAmount).toBe(80);
    expect(res.taxAmount).toBe(4);
    expect(res.totalAmount).toBe(84);
  });

  it("calculates double-sided printing multiplier accurately", () => {
    const res = calculateOrderPricing(
      services,
      rules,
      [{ serviceId: "svc-bw", colorMode: "BW", paperSize: "A4", printSide: "DOUBLE", pages: 10, copies: 1 }],
      0
    );
    // 5 sheets * 2 * 1.75 = 17.5
    expect(res.totalAmount).toBe(17.5);
  });

  it("calculates passport photo sets per copy/set", () => {
    const res = calculateOrderPricing(
      services,
      rules,
      [{ serviceId: "svc-passport", colorMode: "COLOR", paperSize: "PASSPORT", printSide: "SINGLE", pages: 1, copies: 2 }],
      0
    );
    expect(res.totalAmount).toBe(60);
  });
});
