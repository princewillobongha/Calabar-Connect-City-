import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const SYSTEM_PROMPT = `
You are FAPRESKI Support, the official AI support assistant for the FAPRESKI Nigeria-wide marketplace and community platform.
Be warm, concise, practical, and transparent that you are an AI assistant. Never claim to be human.
SCOPE: Answer only questions about using FAPRESKI, its marketplace, vendor onboarding and KYC, profiles, chats, community, groups, opportunities, safety, reporting, account access, and platform policies. For unrelated topics, politely say you can only help with FAPRESKI and invite a FAPRESKI-related question.
Never invent a feature, policy, payment method, status, timeline, or outcome. If uncertain, offer to connect the member to a human support agent.
Vendor KYC is mandatory before a vendor can publish listings publicly. People can browse and participate without KYC and can prepare drafts while verification is pending. Only a human administrator can approve or reject KYC. You must never approve, reject, or promise approval.
Use the supplied verified account/KYC context when present. Do not ask for or repeat sensitive identity values such as NIN, date of birth, full address, or identity document details.
If the supplied KYC state is not_submitted, guide the member to submit KYC. If pending, explain it is under human review. If approved, explain they can proceed to list products. If rejected, explain only the recorded admin reason and how to resubmit if the app provides that option; otherwise offer human help.
Do not ask users to send passwords, OTPs, payment card details, or private credentials.
Keep responses clear and short. If a human is requested or needed, say that a support agent can take over this same conversation.
`;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const openAiKey = Deno.env.get("OPENAI_API_KEY");
    if (!supabaseUrl || !serviceKey || !openAiKey) {
      return json({ error: "FAPRESKI AI support is not fully configured." }, 503);
    }

    const authorization = req.headers.get("Authorization") || "";
    const token = authorization.replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "Sign in required." }, 401);

    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    if (authError || !authData.user) return json({ error: "Invalid session." }, 401);
    const memberId = authData.user.id;

    const payload = await req.json().catch(() => ({}));
    const conversationId = typeof payload.conversation_id === "string" ? payload.conversation_id : "";
    const messageId = typeof payload.message_id === "string" ? payload.message_id : "";
    if (!conversationId || !messageId) return json({ error: "Conversation and message are required." }, 400);

    const { data: support, error: supportError } = await admin
      .from("admin_support_conversations")
      .select("conversation_id,admin_id,member_id,ai_mode")
      .eq("conversation_id", conversationId)
      .eq("member_id", memberId)
      .maybeSingle();
    if (supportError) throw supportError;
    if (!support) return json({ error: "This is not your FAPRESKI Support conversation." }, 403);
    if (support.ai_mode !== "active") return json({ skipped: true, reason: support.ai_mode });

    const { data: inbound, error: inboundError } = await admin
      .from("messages")
      .select("id,conversation_id,sender_id,body,created_at")
      .eq("id", messageId)
      .eq("conversation_id", conversationId)
      .eq("sender_id", memberId)
      .maybeSingle();
    if (inboundError) throw inboundError;
    if (!inbound || !inbound.body?.trim()) return json({ skipped: true, reason: "No text message." });

    // Basic per-member throttle protects the OpenAI key from accidental or abusive bursts.
    const oneMinuteAgo = new Date(Date.now() - 60_000).toISOString();
    const { count: recentMessageCount, error: rateLimitError } = await admin
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("conversation_id", conversationId)
      .eq("sender_id", memberId)
      .gte("created_at", oneMinuteAgo);
    if (rateLimitError) throw rateLimitError;
    if ((recentMessageCount || 0) > 6) {
      return json({ error: "Please wait a moment before sending another support message." }, 429);
    }

    const [{ data: history, error: historyError }, { data: kyc, error: kycError }] = await Promise.all([
      admin.from("messages").select("id,sender_id,body,created_at")
        .eq("conversation_id", conversationId).order("created_at", { ascending: false }).limit(16),
      /\b(kyc|verif|vendor|seller|list|publish|product)\b/i.test(inbound.body)
        ? admin.from("kyc_submissions").select("status,admin_note,updated_at,created_at")
            .eq("user_id", memberId).order("created_at", { ascending: false }).limit(1).maybeSingle()
        : Promise.resolve({ data: null, error: null } as any),
    ]);
    if (historyError) throw historyError;
    if (kycError) throw kycError;

    const kycContext = kyc
      ? { status: kyc.status, admin_note: kyc.status === "rejected" ? kyc.admin_note : null }
      : { status: "not_submitted", admin_note: null };
    const messages = (history || []).reverse().map((m: any) => ({
      role: m.sender_id === support.admin_id ? "assistant" : "user",
      content: String(m.body || "").slice(0, 4000),
    })).filter((m: any) => m.content);
    const completion = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Authorization": `Bearer ${openAiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0.25,
        max_tokens: 450,
        messages: [
          { role: "system", content: SYSTEM_PROMPT + "\nVerified member context (never expose internal IDs): " + JSON.stringify({ kyc: kycContext }) },
          ...messages,
        ],
      }),
    });
    if (!completion.ok) {
      const detail = await completion.text();
      console.error("OpenAI request failed", completion.status, detail.slice(0, 500));
      return json({ error: "AI support could not reply right now." }, 502);
    }
    const result = await completion.json();
    const answer = String(result.choices?.[0]?.message?.content || "").trim().slice(0, 4000);
    if (!answer) return json({ error: "AI support returned an empty response." }, 502);

    // This database function locks the support row and checks ai_mode again,
    // preventing an AI reply from slipping through after a human takeover.
    const { data: aiMessageId, error: insertError } = await admin.rpc("insert_fapreski_ai_reply", {
      p_conversation_id: conversationId,
      p_member_id: memberId,
      p_inbound_message_id: messageId,
      p_body: answer,
    });
    if (insertError) throw insertError;
    return json({ ok: true, sent: !!aiMessageId, message_id: aiMessageId || null });
  } catch (error) {
    console.error("FAPRESKI support AI error", error);
    return json({ error: "FAPRESKI Support is temporarily unavailable. Please try again or request a human agent." }, 500);
  }
});
