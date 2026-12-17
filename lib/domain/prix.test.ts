import { describe, expect, it } from "vitest";
import { formaterPrix } from "./prix";

describe("formaterPrix", () => {
  it("convertit des centimes en euros au format français", () => {
    expect(formaterPrix(43000)).toBe("430,00\u00a0€");
  });

  it("refuse un montant qui n'est pas un entier", () => {
    expect(() => formaterPrix(430.5)).toThrow();
  });
});