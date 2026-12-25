// Copyright 2026 Rockyljewell
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it, vi } from "vitest";
import { generatePNG, scanImage, scanVerifiedEan13Image } from "../src/node";

const data = "5901234123457";

describe("experimental single EAN-13 verified image", () => {
  it("returns a primary barcode with original metadata only when the alternate agrees", async () => {
    const png = new Uint8Array(await generatePNG(data, { symbology: "ean13", scale: 4 }));
    const original = png.slice();
    const verify = vi.fn(async (encoded: Uint8Array) => {
      expect(encoded).toEqual(original);
      encoded.fill(0); // the verifier never owns the caller's buffer
      return [data];
    });
    const found = await scanVerifiedEan13Image(png, verify);
    expect(found?.data).toBe(data);
    expect(found?.symbology).toBe("ean13");
    expect(verify).toHaveBeenCalledTimes(1);
    expect(png).toEqual(original);
  });

  it("rejects conflicting, absent and ambiguous verifier results without changing ordinary scanImage", async () => {
    const png = new Uint8Array(await generatePNG(data, { symbology: "ean13", scale: 4 }));
    for (const result of [[], ["9780804816632"], [data, data], [data, "9780804816632"]]) {
      expect(await scanVerifiedEan13Image(png, async () => result)).toBeNull();
    }
    expect((await scanImage(png, { symbologies: ["ean13"] }))[0]?.data).toBe(data);
  });

  it("does not call the alternate if the primary has no EAN-13 result", async () => {
    const png = new Uint8Array(await generatePNG("not an EAN", { symbology: "qr", scale: 4 }));
    const verify = vi.fn(async () => [data]);
    expect(await scanVerifiedEan13Image(png, verify)).toBeNull();
    expect(verify).not.toHaveBeenCalled();
  });

  it("propagates alternate reader errors", async () => {
    const png = new Uint8Array(await generatePNG(data, { symbology: "ean13", scale: 4 }));
    await expect(scanVerifiedEan13Image(png, async () => { throw new Error("offline"); })).rejects.toThrow("offline");
  });
});
