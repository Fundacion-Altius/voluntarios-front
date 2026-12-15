export const dynamic = "force-dynamic";

// Lets the entry page (voluntarios-entry) check that this front server is awake.
export function GET() {
  return Response.json(
    { status: "ok" },
    {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "no-store",
      },
    },
  );
}
