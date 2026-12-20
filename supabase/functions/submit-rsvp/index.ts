import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function escapeHtml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({ success: false, error: "Método não permitido." }),
      { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  try {
    const body = await req.json();
    const rawName = typeof body.fullName === "string" ? body.fullName : "";
    const fullName = rawName.trim().replace(/\s+/g, " ");
    const confirmed = body.confirmed === true;

    if (fullName.length < 3 || !fullName.includes(" ") || fullName.length > 120) {
      return new Response(
        JSON.stringify({ success: false, error: "Informe nome e sobrenome válidos." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!confirmed) {
      return new Response(
        JSON.stringify({ success: false, error: "Confirme a opção de presença." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const resendApiKey = Deno.env.get("RESEND_API_KEY")!;
    const adminNotifyEmail = Deno.env.get("ADMIN_NOTIFY_EMAIL")!;
    const fromEmail = Deno.env.get("RESEND_FROM_EMAIL") || "Convite Favoreto's <onboarding@resend.dev>";

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

    const { data: existing } = await supabaseAdmin
      .from("rsvps")
      .select("id")
      .ilike("full_name", fullName)
      .limit(1);

    if (existing && existing.length > 0) {
      return new Response(
        JSON.stringify({ success: true, alreadyRegistered: true }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: inserted, error: insertError } = await supabaseAdmin
      .from("rsvps")
      .insert({ full_name: fullName, confirmed: true })
      .select("id, created_at")
      .single();

    if (insertError || !inserted) {
      throw new Error("Erro ao salvar confirmação no banco de dados.");
    }

    const formattedTime = new Intl.DateTimeFormat("pt-BR", {
      dateStyle: "short",
      timeStyle: "medium",
      timeZone: "America/Sao_Paulo",
    }).format(new Date(inserted.created_at));

    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [adminNotifyEmail],
        subject: `Nova confirmação: ${fullName} — Favoreto's Birthday`,
        html: `
          <div style="font-family:sans-serif;background:#FFF9F2;padding:24px;color:#2F2428;border:2px solid #F7DF72;border-radius:12px;">
            <h2 style="margin-top:0;">Nova presença confirmada!</h2>
            <p><strong>Convidado(a):</strong> ${escapeHtml(fullName)}</p>
            <p><strong>Status:</strong> Presença confirmada</p>
            <p><strong>Data e horário do envio:</strong> ${escapeHtml(formattedTime)}</p>
            <hr style="border:none;border-top:1px dashed #ccc;margin:18px 0;" />
            <p style="font-size:13px;color:#5A494F;">Favoreto's Birthday • 30/01/2027 às 17h • Society Favoreto</p>
          </div>
        `,
      }),
    });

    if (!emailResponse.ok) {
      throw new Error("Presença salva, mas falhou ao notificar por e-mail.");
    }

    return new Response(
      JSON.stringify({ success: true, id: inserted.id }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        success: false,
        error: err instanceof Error ? err.message : "Erro interno ao registrar confirmação.",
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});