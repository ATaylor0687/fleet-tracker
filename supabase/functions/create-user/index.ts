import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

function err(msg: string, status = 400) {
  return new Response(JSON.stringify({ error: msg }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

  // Verify the calling user is an admin
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return err("Missing authorization", 401);

  const callerClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user: callerUser } } = await callerClient.auth.getUser();
  if (!callerUser) return err("Unauthorized", 401);

  const { data: callerProfile, error: profileErr } = await callerClient
    .from("user_profiles")
    .select("role, company_id")
    .eq("id", callerUser.id)
    .single();

  if (profileErr || callerProfile?.role !== "admin") return err("Forbidden — admin only", 403);

  let body: { email: string; password: string; displayName: string; role: string; locationIds: string[] };
  try {
    body = await req.json();
  } catch {
    return err("Invalid JSON body");
  }

  const { email, password, displayName, role, locationIds } = body;
  if (!email || !password) return err("email and password are required");

  const adminClient = createClient(supabaseUrl, serviceKey);

  // Create the auth user (email already confirmed — no verification email)
  const { data: created, error: createError } = await adminClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      action: "join_company",
      display_name: displayName || email.split("@")[0],
      company_id: callerProfile.company_id ?? "",
    },
  });

  if (createError) return err(createError.message);

  const userId = created.user.id;

  // Upsert profile with all desired values (trigger may have already inserted a row)
  const { error: upsertErr } = await adminClient.from("user_profiles").upsert({
    id: userId,
    email,
    display_name: displayName || email.split("@")[0],
    company_id: callerProfile.company_id,
    role: role === "admin" ? "admin" : "user",
  }, { onConflict: "id" });

  if (upsertErr) {
    console.error("Profile upsert error:", upsertErr);
    return err("User created but profile setup failed: " + upsertErr.message);
  }

  // Insert location assignments
  if (locationIds && locationIds.length > 0) {
    const { error: locErr } = await adminClient.from("user_location_assignments").insert(
      locationIds.map((locId: string) => ({ user_id: userId, location_id: locId }))
    );
    if (locErr) console.error("Location assignment error:", locErr);
  }

  return new Response(JSON.stringify({ ok: true, userId }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
