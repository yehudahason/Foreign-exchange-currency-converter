export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  const base = searchParams.get("base");
  const quote = searchParams.get("quote");
  const from = searchParams.get("from");

  let res: Response;
  try {
    res = await fetch(
      `https://api.frankfurter.dev/v2/rates?from=${from}&base=${base}&quotes=${quote}`,
      { cache: "no-store" },
    );
  } catch (error) {
    console.error("Upstream rates request failed:", error);
    return Response.json(
      { error: "Upstream API request failed" },
      { status: 502 },
    );
  }

  const contentType = res.headers.get("content-type");

  if (!contentType?.includes("application/json")) {
    console.error("Unexpected response:", {
      status: res.status,
      contentType,
    });

    return Response.json(
      { error: "Upstream API returned invalid response" },
      { status: 502 },
    );
  }

  try {
    const data = await res.json();

    if (!res.ok) {
      return Response.json(data, { status: res.status });
    }
    return Response.json(data);
  } catch (error) {
    console.error("Invalid upstream JSON:", error);
    return Response.json(
      { error: "Upstream API returned invalid response" },
      { status: 502 },
    );
  }
}
