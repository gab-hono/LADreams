import { describe, expect, it } from "vitest";
import { formatPrice } from "./price";

describe("formatPrice", () => {
  it("convertit des centimes en euros au format français", () => {
    expect(formatPrice(43000)).toBe("430,00\u00a0€");
  });

  it("refuse un montant qui n'est pas un entier", () => {
    expect(() => formatPrice(430.5)).toThrow();
  });
});