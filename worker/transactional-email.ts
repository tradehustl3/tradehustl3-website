type MailEnv = { ZOHO_SEND_MAIL_TOKEN?: string; BREVO_API_KEY?: string };
type Mailbox = { email: string; name?: string };
type Message = {
  sender: Mailbox;
  to: Mailbox[];
  replyTo?: Mailbox;
  subject: string;
  htmlContent: string;
  textContent?: string;
};

export function mailConfigured(env: MailEnv): boolean {
  return Boolean(env.ZOHO_SEND_MAIL_TOKEN?.trim() || env.BREVO_API_KEY?.trim());
}

function mailbox({ email, name }: Mailbox) {
  return { address: email, name };
}

// Choose once before sending. Retrying through another provider can duplicate
// purchases or send sign-in links after an ambiguous network failure.
export async function sendTransactional(env: MailEnv, message: Message): Promise<Response> {
  const token = env.ZOHO_SEND_MAIL_TOKEN?.trim();
  const headers = { Accept: "application/json", "Content-Type": "application/json" };
  if (token) {
    return fetch("https://cpaas.zoho.com/v1.1/email", {
      method: "POST",
      redirect: "manual",
      headers: { ...headers, Authorization: "Zoho-enczapikey " + token.replace(/^zoho-enczapikey\s+/i, "") },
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
  const key = env.BREVO_API_KEY?.trim();
  if (!key) throw new Error("Transactional email is not configured.");
  return fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    redirect: "manual",
    headers: { ...headers, "api-key": key },
    body: JSON.stringify(message),
  });
}
