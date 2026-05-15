const BACKEND_BASE_URL =
  process.env.UPDATED_REBOOT_SCHEDULES_API_BASE_URL ??
  process.env.REPORT_API_BASE_URL ??
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  "http://localhost:8080";

const BACKEND_UPLOAD_PATH = process.env.UPDATED_REBOOT_SCHEDULES_API_PATH ?? "/retrieve-email";

export async function POST(request: Request) {
  const formData = await request.formData();

  const backendResponse = await fetch(new URL(BACKEND_UPLOAD_PATH, BACKEND_BASE_URL).toString(), {
    method: "POST",
    body: formData,
  });

  const responseBody = await backendResponse.arrayBuffer();
  const headers = new Headers();

  // 1. Pass through Content-Type (e.g., message/rfc822)
  const contentType = backendResponse.headers.get("content-type");
  if (contentType) {
    headers.set("content-type", contentType);
  }

  // 2. IMPORTANT: Pass through Content-Disposition (the filename)
  const contentDisp = backendResponse.headers.get("content-disposition");
  if (contentDisp) {
    headers.set("content-disposition", contentDisp);
  }

  if (!backendResponse.ok) {
    const errorText = new TextDecoder().decode(responseBody);
    return new Response(errorText || "Unable to upload updated reboot schedules.", {
      status: backendResponse.status,
      headers,
    });
  }

  return new Response(responseBody, {
    status: 200,
    headers,
  });
}
