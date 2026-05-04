const BACKEND_BASE_URL = process.env.REPORT_API_BASE_URL ?? process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080";

export async function GET() {
  const backendResponse = await fetch(new URL("/health", BACKEND_BASE_URL).toString(), {
    method: "GET",
  });

  const responseBody = await backendResponse.text();
  const headers = new Headers();

  const contentType = backendResponse.headers.get("content-type");
  if (contentType) {
    headers.set("content-type", contentType);
  }

  if (!backendResponse.ok) {
    return new Response(responseBody || "Health check failed.", {
      status: backendResponse.status,
      headers,
    });
  }

  return new Response(responseBody, {
    status: backendResponse.status,
    headers,
  });
}