import { describe, it, expect } from "vitest";

describe("OffscreenCanvas probe", () => {
  it("offscreen capabilities", () => {
    const out: Record<string, unknown> = {};
    try {
      const oc = new OffscreenCanvas(8, 8);
      out.ocW = oc.width;
      out.ocH = oc.height;
      out.ocGetContext = typeof oc.getContext;
      const ctx = oc.getContext("2d") as any;
      out.ctxType = ctx === null ? "null" : typeof ctx;
      if (ctx) {
        out.methods = ["fillRect", "drawImage", "getImageData", "createImageData", "putImageData", "clearRect"]
          .map((m) => `${m}:${typeof ctx[m]}`);
        ctx.fillStyle = "red";
        ctx.fillRect(0, 0, 8, 8);
        const img = ctx.getImageData(0, 0, 8, 8);
        out.imgLen = img?.data?.length;
        out.px0 = img ? Array.from(img.data.slice(0, 4)) : null;
      }
    } catch (e) {
      out.error = String(e);
    }
    console.log("OFFSCREEN:", JSON.stringify(out));
    expect(true).toBe(true);
  });

  it("createFramebuffer probe via surfaces module", async () => {
    const { createFramebuffer, mipChainFor } = await import("../../src/render/surfaces");
    const fb = createFramebuffer(100, 100);
    console.log("FB:", JSON.stringify(fb ? { w: fb.width, h: fb.height, pixelsType: fb.pixels.constructor.name, tex: !!fb.texture } : null));
    const fb0 = createFramebuffer(0, 0);
    console.log("FB00:", fb0 === null);
    const fb01 = createFramebuffer(0, 100);
    console.log("FB01:", fb01 === null);
    expect(true).toBe(true);
  });
});
