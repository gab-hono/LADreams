import { describe, expect, it } from "vitest";
import { applyCommission } from "./pricing";

describe("applyCommission", () => {
  it("reproduit les montants du sujet avec une marge de 10 %", () => {
    expect(applyCommission(39_091, 10)).toBe(43_000);
    expect(applyCommission(45_000, 10)).toBe(49_500);
  });

  it("arrondit au centime le plus proche", () => {
    expect(applyCommission(39_999, 8)).toBe(43_199); // 43 198,92 → 43 199
  });

  it("refuse un prix ou un taux invalide", () => {
    expect(() => applyCommission(100.5, 10)).toThrow();
    expect(() => applyCommission(10_000, -5)).toThrow();
  });
});