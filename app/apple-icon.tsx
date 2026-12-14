import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";
export default function Icon() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#07080c" }}>
      <svg width="116" height="116" viewBox="0 0 32 32" fill="none"><path d="M3 13.5C6.2 6.8 12 3.5 18.4 3.5c4.4 0 8.2 1.5 10.6 4.3" stroke="#3f6bff" strokeWidth="3.2" strokeLinecap="round" /><rect x="4.5" y="17" width="5.2" height="11.5" rx="1.6" fill="#3f6bff" /><rect x="13.4" y="21" width="5.2" height="7.5" rx="1.6" fill="#3f6bff" /><rect x="22.3" y="25" width="5.2" height="3.5" rx="1.6" fill="#3f6bff" /></svg>
    </div>,
    size,
  );
}
