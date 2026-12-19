import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { HELP_FALLBACK } from "../app/help/knowledge-base";
import { smallTalkReply } from "../app/help/help-small-talk";

const cases: Array<[string, string]> = [
  ["hello", "greeting"], ["Hey!", "greeting"], ["yo", "greeting"], ["sup", "greeting"], ["whats up", "greeting"],
  ["What's up fam?", "greeting"], ["wassup bro", "greeting"], ["hey there", "greeting"], ["hey, what's up", "greeting"],
  ["good morning", "greeting"], ["heyyy", "greeting"],
  ["how are you", "how_are_you"], ["hey how are you doing?", "how_are_you"],
  ["thanks!", "thanks"], ["thank you so much", "thanks"],
  ["bye", "goodbye"], ["ok", "acknowledge"],
  ["are you a bot?", "who_are_you"], ["Who are you", "who_are_you"], ["is this a real person", "who_are_you"],
  ["Hola", "greeting"], ["¿Qué tal?", "how_are_you"], ["buenos días", "greeting"], ["gracias", "thanks"],
];

test("greetings and small talk get a friendly reply", () => {
  for (const [message, intent] of cases) {
    assert.equal(smallTalkReply(message)?.intent, intent, message);
  }
});

test("real questions are never swallowed as small talk", () => {
  for (const message of [
    "hey how much is the book", "hello I need a resume", "what is up with my order", "thanks but where is my ebook",
    "ok so how much", "hi i am new", "refund", "hola necesito un resume para soldador", "", "   ",
    "hey hey hey hey hey hey hey hey hey",
  ]) {
    assert.equal(smallTalkReply(message), null, message);
  }
});

test("Spanish small talk is answered in Spanish, English in English", () => {
  assert.match(smallTalkReply("hola")!.text, /bienvenido/);
  assert.match(smallTalkReply("hey")!.text, /welcome to TRADE HUSTL3/);
});

test("small talk replies state no prices, policies or features, and stay short", () => {
  for (const [message] of cases) {
    const reply = smallTalkReply(message)!.text;
    assert.doesNotMatch(reply, /\$\d|subscription|refund|guarantee/i, message);
    assert.ok(reply.split(/\s+/).length <= 40, `too long: ${message}`);
    assert.doesNotMatch(reply, /as an ai|how may i assist|i'm just a bot/i, message);
  }
});

test("no reply sounds unprepared", () => {
  assert.doesNotMatch(HELP_FALLBACK.answer, /don['’]t have an answer|don['’]t know/i);
  for (const [message] of cases) assert.doesNotMatch(smallTalkReply(message)!.text, /don['’]t (have an answer|know)/i);
});

test("the bot answers small talk before the FAQ search or the chat model", () => {
  const source = readFileSync(new URL("../app/help/help-bot.tsx", import.meta.url), "utf8");
  const ask = source.slice(source.indexOf("const ask = "));
  assert.ok(ask.indexOf("smallTalkReply(text)") > -1, "ask() uses smallTalkReply");
  assert.ok(ask.indexOf("smallTalkReply(text)") < ask.indexOf("if (chatOn)"), "small talk runs before chat");
  assert.ok(ask.indexOf("smallTalkReply(text)") < ask.indexOf("searchHelp(text)"), "small talk runs before the FAQ search");
});
