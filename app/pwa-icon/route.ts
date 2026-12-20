import { ImageResponse } from "next/og";
import { createElement } from "react";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const size = Number(url.searchParams.get("size") || 192);

  if (![180, 192, 512].includes(size)) {
    return new Response("Invalid size", { status: 400 });
  }

  return new ImageResponse(
    createElement(
      "div",
      {
        style: {
          display: "flex",
          width: "100%",
          height: "100%",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#1e293b",
        },
      },
      createElement(
        "div",
        {
          style: {
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: size * 0.68,
            height: size * 0.68,
            borderRadius: size * 0.16,
            backgroundColor: "#2563eb",
            color: "#ffffff",
            fontSize: size * 0.25,
            fontWeight: 800,
          },
        },
        "RM"
      )
    ),
    {
      width: size,
      height: size,
    }
  );
}