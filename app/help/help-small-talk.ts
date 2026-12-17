/**
 * Greetings and small talk for the HUSTL3 BOT ("hello", "what's up", "thanks").
 *
 * Runs in the browser before the knowledge base or the chat model, whether chat
 * is on or off, so a plain "yo" gets a friendly reply instead of the "I don't
 * found" fallback, and doesn't spend a model call.
 *
 * It answers only when the whole message is small talk. "Hey, how much is the
 * book?" is a real question and goes to the normal answer. Replies state no
 * product facts, so there is nothing here that can go stale.
 */
import { normalizeHelpText } from "./help-search";

export type SmallTalkIntent = "greeting" | "how_are_you" | "thanks" | "goodbye" | "who_are_you" | "acknowledge";

export type SmallTalkReply = { intent: SmallTalkIntent; text: string };

// Words people tack on ("hey there", "yo bot", "what's up fam"). Ignored when matching.
const FILLER = "(?: (?:there|bot|hustl3|hustl3 bot|trade hustl3|man|bro|bruh|fam|yall|y all|guys|everyone|boss|chief|my friend|again|so much|a lot|lol|haha|amigo))*";

const EN: ReadonlyArray<[SmallTalkIntent, RegExp]> = [
  ["how_are_you", /^(?:hi |hello |hey |yo )?(?:how are you|how are ya|how r u|how you doing|how ya doing|how are you doing|hows it going|how is it going|hows your day|you good|u good|wyd)$/],
  ["greeting", /^(?:hi|hii+|hello|helo|hey|heyy+|hey hey|yo|yoo+|sup|wassup|wasup|whats up|what up|whats good|whats happening|howdy|good morning|good afternoon|good evening|gm|morning|evening|greetings)$/],
  ["thanks", /^(?:thanks|thank you|thank u|thx|ty|tysm|appreciate it|appreciate you|much appreciated|preciate it|cool thanks|ok thanks|okay thanks|thanks bot)$/],
  ["goodbye", /^(?:bye|bye bye|goodbye|good bye|later|see ya|see you|see you later|peace|peace out|im out|gotta go|take care|cya|ttyl)$/],
  ["who_are_you", /^(?:who are you|what are you|are you a bot|are you real|are you human|are you a person|is this a bot|is this a real person|am i talking to a bot|are you ai|are you an ai)$/],
  ["acknowledge", /^(?:ok|okay|k|kk|cool|nice|bet|got it|gotcha|alright|aight|sounds good|word|dope|great|perfect|for sure)$/],
];

const ES: ReadonlyArray<[SmallTalkIntent, RegExp]> = [
  ["how_are_you", /^(?:hola )?(?:como estas|como esta|que tal|como te va|como andas)$/],
  ["greeting", /^(?:hola|buenas|buenos dias|buenas tardes|buenas noches|que onda|que pasa|saludos)$/],
  ["thanks", /^(?:gracias|muchas gracias|mil gracias|te agradezco)$/],
  ["goodbye", /^(?:adios|chao|chau|hasta luego|nos vemos|cuidate)$/],
  ["who_are_you", /^(?:quien eres|eres un bot|eres una persona|eres real)$/],
];

const REPLIES: Record<"en" | "es", Record<SmallTalkIntent, string>> = {
  en: {
    greeting: "Hey, welcome to TRADE HUSTL3. What trade are you in, or what are you trying to figure out?",
    how_are_you: "Doing good, thanks for asking. What trade are you in, or what can I help you find?",
    thanks: "Anytime. Anything else I can help you find?",
    goodbye: "Take care, and come back anytime. ENTER • EARN • ELEVATE.",
    who_are_you: "I'm HUSTL3 BOT, the front desk here. I answer questions about the book, the Resume Builder and the site. To reach a person, use tradehustl3.com/contact. What can I help you find?",
    acknowledge: "Got it. What else can I help you find?",
  },
  es: {
    greeting: "Hola, bienvenido a TRADE HUSTL3. ¿En qué oficio trabajas o qué estás tratando de resolver?",
    how_are_you: "Todo bien, gracias por preguntar. ¿En qué oficio trabajas o qué te ayudo a encontrar?",
    thanks: "Con gusto. ¿Algo más en que te pueda ayudar?",
    goodbye: "Cuídate y vuelve cuando quieras. ENTER • EARN • ELEVATE.",
    who_are_you: "Soy HUSTL3 BOT, la recepción del sitio. Respondo preguntas sobre el libro, el Resume Builder y el sitio. Para hablar con una persona, usa tradehustl3.com/contact. ¿En qué te ayudo?",
    acknowledge: "Entendido. ¿En qué más te ayudo?",
  },
};

/** Lowercase, no accents or punctuation, repeated letters squeezed ("heyyy" stays matchable). */
function smallTalkText(text: string): string {
  const plain = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[¿¡]/g, "");
  return normalizeHelpText(plain).replace(/[.$]/g, " ").replace(/\s+/g, " ").trim();
}

/** A friendly reply when the whole message is small talk; null otherwise. */
export function smallTalkReply(message: string): SmallTalkReply | null {
  const text = smallTalkText(message);
  if (!text || text.split(" ").length > 8) return null;
  const filler = new RegExp(`${FILLER}$`);
  const core = text.replace(filler, "").trim();
  // "hey, what's up" and "hi thanks": try the whole message, then without a leading greeting.
  // The un-stripped text too, so "are you a bot" keeps its last word.
  const candidates = [core, core.replace(/^(?:hi|hello|hey|yo|hola|buenas) /, ""), text];
  for (const candidate of candidates) {
    for (const [lang, table] of [["es", ES], ["en", EN]] as const) {
      for (const [intent, pattern] of table) {
        if (pattern.test(candidate)) return { intent, text: REPLIES[lang][intent] };
      }
    }
  }
  return null;
}
