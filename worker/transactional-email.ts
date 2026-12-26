export type Agent = "RESUME" | "BOOKS" | "EDUCATION" | "OPERATIONS";
export type MailEnv = Partial<Record<`ZOHO_${Agent}_TOKEN`, string>> & {
  ZOHO_SEND_MAIL_TOKEN?: string;
  ZOHO_AGENT_MODE?: string;
};
type Mailbox = { email: string; name?: string };
type Message = {
  sender: Mailbox;
  to: Mailbox[];
  replyTo?: Mailbox;
  subject: string;
  htmlContent: string;
  textContent?: string;
};

/** Website email goes only through Zoho CPaaS (the older second provider was removed Dec 2026). */
export function mailConfigured(env: MailEnv): boolean {
  return Boolean(env.ZOHO_SEND_MAIL_TOKEN?.trim());
}

function mailbox({ email, name }: Mailbox) {
  return { address: email, name };
}

// Choose once before sending. Retrying through another provider can duplicate
// purchases or send sign-in links after an ambiguous network failure.
export async function sendTransactional(env: MailEnv, message: Message, agent?: Agent): Promise<Response> {
  const token = agent && env.ZOHO_AGENT_MODE === "live" ? env[`ZOHO_${agent}_TOKEN`]?.trim() : undefined;
  return deliver(env, message, token || env.ZOHO_SEND_MAIL_TOKEN?.trim());
}

async function deliver(_env: MailEnv, message: Message, token?: string): Promise<Response> {
  if (!token) throw new Error("Transactional email is not configured.");
  return fetch("https://cpaas.zoho.com/v1.1/email", {
    method: "POST",
    redirect: "manual",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: "Zoho-enczapikey " + token.replace(/^zoho-enczapikey\s+/i, ""),
    },
    body: JSON.stringify({
      from: mailbox(message.sender),
      to: message.to.map(recipient => ({ email_address: mailbox(recipient) })),
      reply_to: message.replyTo ? [mailbox(message.replyTo)] : undefined,
      subject: message.subject,
      htmlbody: message.htmlContent,
      textbody: message.textContent,
      track_clicks: false,
      track_opens: false,
    }),
  });
}

const founder = "founder@tradehustl3.com";
const operationsSender = { name: "TRADE HUSTL3 Operations", email: "updates@tradehustl3.com" };

export async function alertExhaustedJob(env: MailEnv, kind: string, attempts: number) {
  if (env.ZOHO_AGENT_MODE !== "live") return;
  const token = env.ZOHO_OPERATIONS_TOKEN?.trim();
  if (!token) throw new Error("Missing Operations credential");
  const safeKind = kind.replace(/[^a-z_]/g, "");
  const text = `A ${safeKind} job reached ${attempts} attempts. Check lead_delivery_jobs for dead_letter records before retrying.`;
  const response = await deliver(env, {
    sender: operationsSender, to: [{ email: founder }],
    subject: "TRADE HUSTL3 delivery retries exhausted",
    htmlContent: `<p>${text}</p>`, textContent: text,
  }, token);
  if (!response.ok) throw new Error("Operations notification failed");
}

// A unique, operator-supplied run ID and an atomic marker prevent repeated sends.
// No HTTP trigger, customer data, live sign-in links, or shared-token fallback.
export async function testAgents(env: MailEnv & { BOOKS?: R2Bucket }, senders: Record<Agent, string>) {
  const run = env.ZOHO_AGENT_MODE;
  if (!run || !/^test-[a-z0-9-]{4,40}$/.test(run) || !env.BOOKS) return;
  const agents = Object.keys(senders) as Agent[];
  if (!agents.every(a => env[`ZOHO_${a}_TOKEN`]?.trim())) return;
  const key = "ops/mail-checks/" + run;
  if (await env.BOOKS.head(key)) return;
  if (!await env.BOOKS.put(key, "started", { onlyIf: { etagDoesNotMatch: "*" } })) return;
  await Promise.all(agents.map(async agent => {
    const text = `TRADE HUSTL3 website delivery check for ${agent} (${run}). No customer action was taken.`;
    try {
      const result = await deliver(env, {
        sender: { name: "TRADE HUSTL3", email: senders[agent] }, to: [{ email: founder }],
        subject: `[TEST] TH3 ${agent} ${run}`, textContent: text, htmlContent: `<p>${text}</p>`,
      }, env[`ZOHO_${agent}_TOKEN`]?.trim());
      console.log("Zoho agent check", agent, result.status);
    } catch {
      console.error("Zoho agent check failed", agent);
    }
  }));
}
