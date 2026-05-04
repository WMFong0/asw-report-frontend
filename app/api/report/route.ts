const BACKEND_BASE_URL = process.env.REPORT_API_BASE_URL ?? process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080";

export async function POST(request: Request) {
  const formData = await request.formData();
  const body = new URLSearchParams();

  for (const [key, value] of formData.entries()) {
    if (typeof value === "string") {
      body.append(key, value);
    }
  }

  const backendResponse = await fetch(new URL("/report", BACKEND_BASE_URL).toString(), {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });

  if (backendResponse.status === 204) {
    return new Response(null, { status: 204 });
  }

  const responseBody = await backendResponse.arrayBuffer();
  const headers = new Headers();

  const contentType = backendResponse.headers.get("content-type");
  if (contentType) {
    headers.set("content-type", contentType);
  }

  const contentDisposition = backendResponse.headers.get("content-disposition");
  if (contentDisposition) {
    headers.set("content-disposition", contentDisposition);
  }

  if (!backendResponse.ok) {
    const errorText = new TextDecoder().decode(responseBody);
    return new Response(errorText || "Unable to generate report.", {
      status: backendResponse.status,
      headers,
    });
  }

  return new Response(responseBody, {
    status: backendResponse.status,
    headers,
  });
}