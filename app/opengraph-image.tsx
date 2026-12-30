import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

// The picture shown when a link to the site is shared.
export const alt = "gitdrive: your documents, stored in your own GitHub";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const svg = await readFile(join(process.cwd(), "app/icon.svg"), "base64");
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 96, background: "#171918", color: "#fff" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 36 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`data:image/svg+xml;base64,${svg}`} width={160} height={160} alt="" />
          <div style={{ fontSize: 128, letterSpacing: -5 }}>gitdrive</div>
        </div>
        <div style={{ marginTop: 56, fontSize: 48 }}>Your documents, stored in your own GitHub.</div>
        <div style={{ marginTop: 24, fontSize: 32, color: "#f07843" }}>Open source · Self-hosted</div>
      </div>
    ),
    size,
  );
}
