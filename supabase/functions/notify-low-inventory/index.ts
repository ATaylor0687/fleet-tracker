import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const { locationName, notificationEmail, partName, quantityAvailable, reorderPoint } = await req.json();

    const resendKey = Deno.env.get("RESEND_API_KEY");
    if (!resendKey) {
      console.error("RESEND_API_KEY is not configured");
      return new Response(JSON.stringify({ error: "Email service not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const html = `
      <div style="font-family: system-ui, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px 24px;">
        <div style="background: #fff7ed; border: 1px solid #fed7aa; border-radius: 12px; padding: 20px 24px; margin-bottom: 24px;">
          <p style="margin: 0; font-size: 13px; font-weight: 600; color: #c2410c; text-transform: uppercase; letter-spacing: 0.05em;">Low Inventory Alert</p>
          <h1 style="margin: 8px 0 0; font-size: 22px; font-weight: 700; color: #1e293b;">${partName}</h1>
          <p style="margin: 6px 0 0; font-size: 14px; color: #64748b;">${locationName}</p>
        </div>
        <table style="width: 100%; border-collapse: collapse; background: #f8fafc; border-radius: 8px; overflow: hidden;">
          <tr>
            <td style="padding: 12px 16px; font-size: 13px; color: #64748b; border-bottom: 1px solid #e2e8f0;">Current quantity</td>
            <td style="padding: 12px 16px; font-size: 14px; font-weight: 700; color: #dc2626; text-align: right; border-bottom: 1px solid #e2e8f0;">${quantityAvailable}</td>
          </tr>
          <tr>
            <td style="padding: 12px 16px; font-size: 13px; color: #64748b;">Reorder point</td>
            <td style="padding: 12px 16px; font-size: 14px; font-weight: 600; color: #1e293b; text-align: right;">${reorderPoint}</td>
          </tr>
        </table>
        <p style="margin: 24px 0 0; font-size: 13px; color: #94a3b8;">This alert was sent automatically by MainTrackRC when inventory fell to or below the reorder point.</p>
      </div>
    `;

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${resendKey}`,
      },
      body: JSON.stringify({
        from: "MainTrackRC Alerts <alerts@maintrackrc.com>",
        to: [notificationEmail],
        subject: `Low Inventory: ${partName} at ${locationName}`,
        html,
      }),
    });

    if (!res.ok) {
      const body = await res.text();
      console.error("Resend error:", body);
      return new Response(JSON.stringify({ error: "Failed to send email" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("notify-low-inventory error:", err);
    return new Response(JSON.stringify({ error: "Internal error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
