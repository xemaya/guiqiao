// Painting density is a property of an atlas. It is independent of the render buffer.
// The optional high-DPI budget applies BEFORE Pace adjusts the cost of a slow frame.
export const CLASSIC = Object.freeze({ native: false, rim: 1, lod: 0.75, bloom: 0.55, grain: 0.022 });
export const CLEAR = Object.freeze({ native: true, rim: 0.3, lod: 0.63, bloom: 0.29, grain: 0.007 });

export function bufferSize(width, height, deviceScale, quality, native, maxSide = Infinity) {
  const limit = native
    ? Math.min(3, 2160 / height, Math.sqrt((3840 * 2160) / (width * height)))
    : Math.min(2, 1440 / height);
  const fullScale = Math.min(deviceScale || 1, limit, maxSide / Math.max(width, height));
  const scale = fullScale * quality;
  const w = Math.max(2, Math.round(width * scale));
  const h = Math.max(2, Math.round(height * scale));
  // Above QHD keep the separate resolve target (the wing pass samples the other
  // buffer) but avoid a 4-sample RGBA16F renderbuffer costing 253 MiB at 4K.
  // Select from the full output size. Turning 4x MSAA back on while Pace is
  // stepping down would increase the memory cost of a lower quality setting.
  return { w, h, samples: native && width * height * fullScale ** 2 > 4_000_000 ? 0 : 4 };
}
