import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";
export default function Icon() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#07080c" }}>
      <svg width="120" height="120" viewBox="0 0 32 32" fill="none"><path d="M4.5 8.5C13 8.5 12.5 23 21 23" stroke="#3f6bff" strokeWidth="3.6" strokeLinecap="round" /><circle cx="26" cy="23" r="3.6" fill="#c9f26b" /></svg>
    </div>,
    size,
  );
}
