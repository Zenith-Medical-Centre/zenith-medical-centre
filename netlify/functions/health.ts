import type { Handler } from "@netlify/functions";

export const handler: Handler = async (event) => {
  if (event.httpMethod !== "GET") {
    return {
      statusCode: 405,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        "Allow": "GET",
      },
      body: JSON.stringify({
        success: false,
        message: "Method not allowed",
      }),
    };
  }

  return {
    statusCode: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
    body: JSON.stringify({
      success: true,
      service: "ZMC Consultation",
      message: "Server-side functions are running.",
    }),
  };
};
