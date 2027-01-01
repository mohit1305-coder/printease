import { ColorMode, PaperSize, PrintSide, PricingUnit } from "@prisma/client";

export interface ServiceConfig {
  id: string;
  code: string;
  name: string;
  pricingUnit: PricingUnit;
  basePrice: number;
  isAddon: boolean;
}

export interface PricingRuleConfig {
  id: string;
  serviceId: string;
  name: string;
  colorMode: ColorMode | null;
  paperSize: PaperSize | null;
  printSide: PrintSide | null;
  minPages: number;
  maxPages: number | null;
  unitPrice: number;
  doubleSideRate: number;
  isActive: boolean;
}

export interface PriceLineInput {
  serviceId: string;
  fileId?: string;
  fileName?: string;
  colorMode: ColorMode;
  paperSize: PaperSize;
  printSide: PrintSide;
  pages: number;
  copies: number;
  addonIds?: string[];
  notes?: string;
}

export interface CalculatedLineItem extends PriceLineInput {
  serviceName: string;
  matchedRuleName: string;
  unitPrice: number;
  addonAmount: number;
  lineTotal: number;
  effectivePages: number;
}

export interface PriceCalculationResult {
  items: CalculatedLineItem[];
  totalPages: number;
  totalCopies: number;
  subtotalAmount: number;
  taxRatePercent: number;
  taxAmount: number;
  totalAmount: number;
}

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Matches the most specific active PricingRule for the given service and print attributes.
 */
export function resolveUnitPriceAndDoubleRate(
  service: ServiceConfig,
  rules: PricingRuleConfig[],
  input: PriceLineInput
): { unitPrice: number; doubleSideRate: number; ruleName: string } {
  const totalPagesVolume = Math.max(1, input.pages) * Math.max(1, input.copies);
  const candidates = rules
    .filter((r) => r.isActive && r.serviceId === service.id)
    .filter((r) => (r.colorMode ? r.colorMode === input.colorMode : true))
    .filter((r) => (r.paperSize ? r.paperSize === input.paperSize : true))
    .filter((r) => (r.printSide ? r.printSide === input.printSide : true))
    .filter((r) => totalPagesVolume >= r.minPages && (r.maxPages == null || totalPagesVolume <= r.maxPages));

  if (candidates.length === 0) {
    return {
      unitPrice: service.basePrice,
      doubleSideRate: 1.8,
      ruleName: "Base Service Rate",
    };
  }

  // Prefer rules with more explicit attribute matches + higher minPages threshold
  candidates.sort((a, b) => {
    const scoreA =
      (a.colorMode ? 4 : 0) +
      (a.paperSize ? 4 : 0) +
      (a.printSide ? 2 : 0) +
      (a.minPages > 1 ? 1 : 0);
    const scoreB =
      (b.colorMode ? 4 : 0) +
      (b.paperSize ? 4 : 0) +
      (b.printSide ? 2 : 0) +
      (b.minPages > 1 ? 1 : 0);
    if (scoreB !== scoreA) return scoreB - scoreA;
    return b.minPages - a.minPages;
  });

  const best = candidates[0];
  return {
    unitPrice: best.unitPrice,
    doubleSideRate: best.doubleSideRate || 1.8,
    ruleName: best.name,
  };
}

/**
 * Pure deterministic pricing engine used both for live preview API and authoritative checkout calculation.
 */
export function calculateOrderPricing(
  services: ServiceConfig[],
  rules: PricingRuleConfig[],
  inputs: PriceLineInput[],
  taxRatePercent: number
): PriceCalculationResult {
  const serviceMap = new Map(services.map((s) => [s.id, s]));
  const calculatedItems: CalculatedLineItem[] = [];

  let totalPages = 0;
  let totalCopies = 0;
  let subtotal = 0;

  for (const input of inputs) {
    const service = serviceMap.get(input.serviceId);
    if (!service) {
      throw new Error(`Unknown or inactive service ID: ${input.serviceId}`);
    }

    const pages = Math.max(1, Math.floor(input.pages || 1));
    const copies = Math.max(1, Math.floor(input.copies || 1));
    const { unitPrice, doubleSideRate, ruleName } = resolveUnitPriceAndDoubleRate(service, rules, {
      ...input,
      pages,
      copies,
    });

    let baseLineTotal = 0;
    if (service.pricingUnit === "PER_PAGE") {
      if (input.printSide === "DOUBLE" && pages > 1) {
        const sheets = Math.floor(pages / 2);
        const remainder = pages % 2;
        const singleCopyCost = sheets * unitPrice * doubleSideRate + remainder * unitPrice;
        baseLineTotal = singleCopyCost * copies;
      } else {
        baseLineTotal = pages * copies * unitPrice;
      }
    } else if (service.pricingUnit === "PER_SET") {
      baseLineTotal = copies * unitPrice;
    } else if (service.pricingUnit === "PER_FILE") {
      baseLineTotal = copies * unitPrice;
    } else {
      // FLAT
      baseLineTotal = unitPrice;
    }

    let addonAmount = 0;
    for (const addonId of input.addonIds ?? []) {
      const addon = serviceMap.get(addonId);
      if (!addon) continue;
      const addonRule = resolveUnitPriceAndDoubleRate(addon, rules, {
        ...input,
        serviceId: addon.id,
        pages,
        copies,
      });
      if (addon.pricingUnit === "PER_PAGE") {
        addonAmount += pages * copies * addonRule.unitPrice;
      } else if (addon.pricingUnit === "PER_FILE" || addon.pricingUnit === "PER_SET") {
        addonAmount += copies * addonRule.unitPrice;
      } else {
        addonAmount += addonRule.unitPrice;
      }
    }

    const lineTotal = roundCurrency(baseLineTotal + addonAmount);
    totalPages += pages * copies;
    totalCopies += copies;
    subtotal = roundCurrency(subtotal + lineTotal);

    calculatedItems.push({
      ...input,
      pages,
      copies,
      serviceName: service.name,
      matchedRuleName: ruleName,
      unitPrice: roundCurrency(unitPrice),
      addonAmount: roundCurrency(addonAmount),
      lineTotal,
      effectivePages: pages * copies,
    });
  }

  const normalizedTaxRate = Math.max(0, taxRatePercent);
  const taxAmount = roundCurrency((subtotal * normalizedTaxRate) / 100);
  const totalAmount = roundCurrency(subtotal + taxAmount);

  return {
    items: calculatedItems,
    totalPages,
    totalCopies,
    subtotalAmount: subtotal,
    taxRatePercent: normalizedTaxRate,
    taxAmount,
    totalAmount,
  };
}
