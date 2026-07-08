import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface OverduePart {
  equipmentName: string;
  partName: string;
  intervalLabel: string;
  lastInspectedAt: string | null;
  overdueDays: number;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const { locationName, notificationEmail, overdueParts } = await req.json() as {
      locationName: string;
      notificationEmail: string;
      overdueParts: OverduePart[];
    };

    const resendKey = Deno.env.get("RESEND_API_KEY");
    if (!resendKey) {
      console.error("RESEND_API_KEY is not configured");
      return new Response(JSON.stringify({ error: "Email service not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const partRows = overdueParts.map((p) => {
      const lastChecked = p.lastInspectedAt
        ? new Date(p.lastInspectedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
        : "Never";
      return `
        <tr>
          <td style="padding: 12px 16px; font-size: 13px; color: #1e293b; border-bottom: 1px solid #e2e8f0;">${p.equipmentName}</td>
          <td style="padding: 12px 16px; font-size: 13px; color: #1e293b; border-bottom: 1px solid #e2e8f0;">${p.partName}</td>
          <td style="padding: 12px 16px; font-size: 13px; color: #64748b; border-bottom: 1px solid #e2e8f0;">${p.intervalLabel}</td>
          <td style="padding: 12px 16px; font-size: 13px; color: #64748b; border-bottom: 1px solid #e2e8f0;">${lastChecked}</td>
          <td style="padding: 12px 16px; font-size: 13px; font-weight: 700; color: #dc2626; text-align: right; border-bottom: 1px solid #e2e8f0;">${p.overdueDays}d overdue</td>
        </tr>
      `;
    }).join("");

    const count = overdueParts.length;

    const html = `
      <div style="font-family: system-ui, sans-serif; max-width: 640px; margin: 0 auto; padding: 32px 24px;">
        <div style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 12px; padding: 20px 24px; margin-bottom: 24px;">
          <p style="margin: 0; font-size: 13px; font-weight: 600; color: #b91c1c; text-transform: uppercase; letter-spacing: 0.05em;">Overdue Inspection Alert</p>
          <h1 style="margin: 8px 0 0; font-size: 22px; font-weight: 700; color: #1e293b;">${count} Overdue ${count === 1 ? "Inspection" : "Inspections"}</h1>
          <p style="margin: 6px 0 0; font-size: 14px; color: #64748b;">${locationName}</p>
        </div>
        <table style="width: 100%; border-collapse: collapse; background: #f8fafc; border-radius: 8px; overflow: hidden;">
          <thead>
            <tr style="background: #f1f5f9;">
              <th style="padding: 10px 16px; font-size: 12px; font-weight: 600; color: #64748b; text-align: left; text-transform: uppercase; letter-spacing: 0.05em;">Equipment</th>
              <th style="padding: 10px 16px; font-size: 12px; font-weight: 600; color: #64748b; text-align: left; text-transform: uppercase; letter-spacing: 0.05em;">Part</th>
              <th style="padding: 10px 16px; font-size: 12px; font-weight: 600; color: #64748b; text-align: left; text-transform: uppercase; letter-spacing: 0.05em;">Schedule</th>
              <th style="padding: 10px 16px; font-size: 12px; font-weight: 600; color: #64748b; text-align: left; text-transform: uppercase; letter-spacing: 0.05em;">Last Checked</th>
              <th style="padding: 10px 16px; font-size: 12px; font-weight: 600; color: #64748b; text-align: right; text-transform: uppercase; letter-spacing: 0.05em;">Status</th>
            </tr>
          </thead>
          <tbody>
            ${partRows}
          </tbody>
        </table>
        <p style="margin: 24px 0 0; font-size: 13px; color: #94a3b8;">This alert was sent automatically by MainTrackRC when overdue inspections were detected. Log into the app and mark each inspection complete to clear these alerts.</p>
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
        subject: `Overdue Inspections: ${count} item${count === 1 ? "" : "s"} at ${locationName}`,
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
    console.error("notify-overdue-inspections error:", err);
    return new Response(JSON.stringify({ error: "Internal error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
