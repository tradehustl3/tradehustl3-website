/**
 * TRADE HUSTL3 help knowledge base.
 *
 * Single source for the HUSTL3 BOT site helper (`app/help/help-bot.tsx`), the
 * public Help page (`/help`, with FAQPage structured data) and `/llms.txt`.
 *
 * Rules for editing:
 * - Every answer must restate something a live page already says. `source` names
 *   that page, so a reviewer can check the claim against it.
 * - Never type a price here. Prices come from the files the rest of the site
 *   already reads (`app/book/editions.ts`, `app/site.ts`), so a price change
 *   updates the bot, the Help page and llms.txt together.
 * - Answers are plain text. The bot never generates text; it only shows these.
 * - Links are internal paths, `mailto:` the support address, or the Amazon
 *   Teacher's Guide listing from `editions.ts`.
 */
import {
  AMAZON_HARDCOVER,
  AMAZON_KINDLE,
  AMAZON_PAPERBACK,
  BOOK_PARTNERSHIPS_EMAIL,
  DIRECT_EBOOK,
  GOOGLE_PLAY_EBOOK,
  GOOGLE_PLAY_TEACHERS_EDITION,
  TEACHERS_GUIDE,
} from "../book/editions";
import { RESUME_BUILDER_PRICE } from "../site";
import { TRADE_TRACKS } from "../resume-builder/trade-content";
import { isToolStoreLive } from "../tools/tool-catalog";
import { PICKER_TEMPLATES, TEMPLATE_LABELS } from "../../worker/resume-templates";

export const HELP_SUPPORT_EMAIL = "support@tradehustl3.com";

export type HelpTopicId = "start" | "book" | "resume" | "free" | "tools" | "support";

export const HELP_TOPICS: readonly { id: HelpTopicId; label: string }[] = [
  { id: "start", label: "Getting started" },
  { id: "book", label: "The book" },
  { id: "resume", label: "Resume Builder" },
  { id: "free", label: "Free resources and email list" },
  { id: "tools", label: "Tools" },
  { id: "support", label: "Help and policies" },
];

export type HelpLink = {
  label: string;
  href: string;
};

export type HelpEntry = {
  id: string;
  topic: HelpTopicId;
  question: string;
  answer: string;
  /** Words and short phrases visitors are likely to type. Lowercase. */
  keywords: readonly string[];
  links: readonly HelpLink[];
  /** The live page this answer restates. */
  source: string;
};

const RESUME_PRICE = `$${RESUME_BUILDER_PRICE}`;

const LINK = {
  home: { label: "Go to the homepage", href: "/" },
  resources: { label: "Open the Resource Center", href: "/resources" },
  certifications: { label: "See certification guides", href: "/resources/certifications" },
  resumeExamples: { label: "See trade resume examples", href: "/resume-examples" },
  sample: { label: "Read the free 7-page sample", href: "/book/sample" },
  book: { label: "See the book", href: "/book" },
  buyBook: { label: "See every format", href: "/book#availability" },
  bookAuthor: { label: "Meet the author", href: "/book#author" },
  bookFaq: { label: "Read the book FAQ", href: "/book#faq" },
  schools: { label: "Ask about copies for a program", href: "/book#schools" },
  teachersGuide: { label: "See the Teacher's Guide", href: "/book#teachers-guide" },
  ebookRefunds: { label: "Read the eBook refund policy", href: "/book/refund-policy" },
  startResume: { label: "Start my free resume preview", href: "/resume-builder/start" },
  resumeRefunds: { label: "Read the resume refund policy", href: "/resume-builder/refund-policy" },
  aiDisclosure: { label: "Read the AI disclosure", href: "/resume-builder/ai-disclosure" },
  topTen: { label: "Get the Top 10 Trades preview", href: "/top-10-trades" },
  join: { label: "Join the email list", href: "/#join-the-movement" },
  tools: { label: "See the tool lists", href: "/tools" },
  contact: { label: "Contact support", href: "/contact" },
  emailSupport: { label: `Email ${HELP_SUPPORT_EMAIL}`, href: `mailto:${HELP_SUPPORT_EMAIL}` },
  dataRequests: { label: "Make a data request", href: "/data-deletion" },
  privacy: { label: "Read the privacy policy", href: "/privacy" },
  terms: { label: "Read the terms", href: "/terms" },
  startHere: { label: "Pick your free plan", href: "/start-here" },
  laneFinder: { label: "Take the 10-question lane finder", href: "/start-here/lane-finder" },
  hvacPath: { label: "See the HVAC career path", href: "/pathways/hvac" },
  maintenancePath: { label: "See the facilities maintenance career path", href: "/pathways/facilities-maintenance" },
  electricalPath: { label: "See the electrical career path", href: "/pathways/electrical" },
  plumbingPath: { label: "See the plumbing career path", href: "/pathways/plumbing" },
  weldingPath: { label: "See the welding career path", href: "/pathways/welding" },
  constructionPath: { label: "See the construction career path", href: "/pathways/construction" },
  educators: { label: "See the page for educators", href: "/educators" },
} as const satisfies Record<string, HelpLink>;

const resumeLooks = PICKER_TEMPLATES.map((key) => TEMPLATE_LABELS[key].label);

function listWords(items: readonly string[]): string {
  if (items.length < 2) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

function toolsAnswer(): string {
  if (isToolStoreLive()) {
    return "Yes, through tool lists picked for trade work. TRADE HUSTL3 doesn't stock or ship tools. The lists link to Amazon. As an Amazon Associate, TRADE HUSTL3 LLC earns from qualifying purchases.";
  }
  return "Not yet. The tool lists for HVAC and facilities maintenance are still being reviewed, and the tools page has a free starter checklist for now. When product links go live, they'll be Amazon affiliate links, and TRADE HUSTL3 may earn from qualifying purchases.";
}

export const HELP_ENTRIES: readonly HelpEntry[] = [
  // Getting started
  {
    id: "what-is-trade-hustl3",
    topic: "start",
    question: "What is TRADE HUSTL3?",
    answer:
      "TRADE HUSTL3 is a skilled-trades career hub built by a tradesman. You'll find free trade guides, certification guides, the TRADE HUSTL3 book and a Resume Builder made for trade work.",
    keywords: ["what is trade hustl3", "about", "trade hustl3", "hustl3", "who are you", "what do you do", "site"],
    links: [LINK.home, LINK.resources],
    source: "/",
  },
  {
    id: "who-is-behind-it",
    topic: "start",
    question: "Who is behind TRADE HUSTL3?",
    answer:
      "TRADE HUSTL3 LLC in Atlanta, Georgia, founded by Zachary Ellis, known as Mr. HUSTL3, an HVAC and facilities maintenance tradesman.",
    keywords: ["who wrote", "wrote", "written", "founder", "owner", "author", "zachary", "ellis", "mr hustl3", "company", "atlanta", "behind"],
    links: [LINK.bookAuthor],
    source: "/book#author",
  },
  {
    id: "new-to-the-trades",
    topic: "start",
    question: "I'm new to the trades. Where should I start?",
    answer:
      "Start Here has a free step-by-step plan for where you are now, whether you're in school, new to the trades, already working, ready to lead or changing careers. Each step says if it's for the Enter, Earn or Elevate stage.",
    keywords: ["new", "start", "beginner", "get into", "career", "no experience", "where do i start", "begin", "change careers", "plan", "start here", "student", "in school", "ready to lead"],
    links: [LINK.startHere, LINK.laneFinder],
    source: "/start-here",
  },
  {
    id: "which-trade-fits",
    topic: "start",
    question: "Which trade is right for me?",
    answer:
      "Take the lane finder: 10 questions, no account and no email. It suggests 2 or 3 trade families and shows which of your answers pointed there. You can send the results link to a parent or counselor.",
    keywords: ["which trade", "right trade", "trade for me", "fit", "quiz", "lane finder", "match", "choose a trade", "pick a trade", "best trade"],
    links: [LINK.laneFinder, LINK.resumeExamples],
    source: "/start-here/lane-finder",
  },
  {
    id: "career-path-maps",
    topic: "start",
    question: "What does a trade career path look like?",
    answer:
      "The career path maps follow HVAC, electrical, plumbing and pipefitting, welding and fabrication, construction and carpentry, and facilities maintenance through six stages, Explore, Train, Enter, Earn, Elevate and Own, with U.S. Bureau of Labor Statistics pay from May 2025 and the credentials each stage asks for.",
    keywords: ["career path", "pathway", "hvac career", "maintenance career", "facilities", "electrician career", "electrical career", "plumber career", "plumbing career", "welder career", "welding career", "carpenter career", "construction career", "how much", "pay", "salary", "stages", "move up", "own business"],
    links: [LINK.hvacPath, LINK.electricalPath, LINK.plumbingPath, LINK.weldingPath, LINK.constructionPath, LINK.maintenancePath],
    source: "/pathways/hvac",
  },

  // The book
  {
    id: "what-is-the-book",
    topic: "book",
    question: "What is the TRADE HUSTL3 book?",
    answer:
      "TRADE HUSTL3: Built by Hustle, Backed by Trades, by Zachary Ellis (Mr. HUSTL3). It has 21 chapters in 4 parts, a directory of 200 trades and a 90-Day Action Plan. No trade experience needed.",
    keywords: ["book", "what is the book", "chapters", "about the book", "built by hustle", "read"],
    links: [LINK.book, LINK.sample],
    source: "/book",
  },
  {
    id: "book-formats-and-prices",
    topic: "book",
    question: "What formats can I buy, and what do they cost?",
    answer:
      `Paperback $${AMAZON_PAPERBACK.price} and hardcover $${AMAZON_HARDCOVER.price}, sold and shipped by Amazon. ` +
      `Kindle eBook $${AMAZON_KINDLE.price} on Amazon. Google Play eBook $${GOOGLE_PLAY_EBOOK.price}. ` +
      `Direct PDF eBook $${DIRECT_EBOOK.price} from TRADE HUSTL3 with secure Stripe checkout.`,
    keywords: ["book", "price", "cost", "how much", "buy", "paperback", "hardcover", "kindle", "ebook", "pdf", "google play", "amazon", "format", "formats", "order the book", "purchase"],
    links: [LINK.buyBook],
    source: "/book",
  },
  {
    id: "book-sample",
    topic: "book",
    question: "Can I read some of the book before I buy?",
    answer:
      "Yes. The free sample is the first seven pages: the cover, opening pages, table of contents and the start of Chapter 1. Enter your email and it opens right away.",
    keywords: ["sample", "free", "preview", "read first", "before i buy", "free pages", "7 pages", "seven pages", "try"],
    links: [LINK.sample],
    source: "/book/sample",
  },
  {
    id: "ebook-delivery",
    topic: "book",
    question: "How do I get the PDF eBook after I pay?",
    answer:
      "A protected download link is emailed to the address you used at checkout. It can take several minutes, so check spam and promotions first.",
    keywords: ["download", "pdf", "ebook", "after i pay", "didn't get", "where is my", "delivery", "email link", "not received"],
    links: [LINK.bookFaq, LINK.emailSupport],
    source: "/book#faq",
  },
  {
    id: "ebook-refund",
    topic: "book",
    question: "Can I get a refund on the PDF eBook?",
    answer:
      "Duplicate charges and delivery problems we can't fix are reviewed and refunded when confirmed. Except where the law requires it, change-of-mind refunds aren't offered once the PDF has been delivered or opened. Amazon purchases follow Amazon's policies.",
    keywords: ["refund", "money back", "ebook refund", "pdf refund", "return the book", "charged twice", "duplicate charge"],
    links: [LINK.ebookRefunds],
    source: "/book/refund-policy",
  },
  {
    id: "print-shipping",
    topic: "book",
    question: "Who ships the paperback and hardcover?",
    answer:
      "Amazon prints, sells and ships them, and handles orders, shipping and returns under Amazon's terms.",
    keywords: ["ship", "shipping", "delivery", "print", "paperback", "hardcover", "return", "amazon order", "tracking"],
    links: [LINK.buyBook],
    source: "/book#faq",
  },
  {
    id: "share-pdf",
    topic: "book",
    question: "Can I share the PDF with my class or team?",
    answer:
      "No. Each PDF is a personal license. For group copies, send a program request from the book page.",
    keywords: ["share", "class", "team", "group", "students", "copies", "license", "multiple"],
    links: [LINK.schools],
    source: "/book#faq",
  },
  {
    id: "teachers-guide",
    topic: "book",
    question: "Is there a Teacher's Guide?",
    answer:
      `Yes. The ${TEACHERS_GUIDE.pages}-page TRADE HUSTL3 Teacher's Guide is a separate companion for educators and programs: lesson plans, an answer key, and reproducible student masters. ` +
      `The paperback is sold on Amazon, and the Teacher's Edition eBook is sold on Google Play Books.`,
    keywords: ["teacher", "teachers guide", "instructor", "educator", "curriculum", "lesson", "answer key", "classroom"],
    links: [LINK.educators, { label: "See it on Amazon", href: TEACHERS_GUIDE.url }, { label: "eBook on Google Play", href: GOOGLE_PLAY_TEACHERS_EDITION.url }],
    source: "/educators",
  },
  {
    id: "schools-and-programs",
    topic: "book",
    question: "I run a school or program. How do I get copies?",
    answer:
      `Use the program copies form on the educators page or the book page. Tell us about your program, the format (including the Teacher's Guide) and about how many copies, and we'll reply by email with options. You can also email ${BOOK_PARTNERSHIPS_EMAIL}.`,
    keywords: ["school", "program", "teach a class", "i teach", "teach", "bulk", "job corps", "workforce", "trade school", "cte", "apprenticeship", "employer", "copies", "order for", "partner"],
    links: [{ label: "Ask about copies for a program", href: "/educators#program-copies" }, LINK.schools],
    source: "/educators",
  },

  {
    id: "book-or-builder",
    topic: "start",
    question: "Book or Resume Builder: which one do I need?",
    answer:
      "The book is the plan: 21 chapters on getting into a trade and moving up, a directory of 200 trades and a 90-Day Action Plan. " +
      `Paperback $${AMAZON_PAPERBACK.price}, hardcover $${AMAZON_HARDCOVER.price}, and the Kindle, Google Play and direct PDF eBooks are $${DIRECT_EBOOK.price} each. The first 7 pages are a free sample. ` +
      `The Resume Builder is the document: a resume and matching cover letter for a job you want now. The preview is free, and unlocking is ${RESUME_PRICE} one time.`,
    keywords: ["book or builder", "book or resume", "book or the resume", "builder or book", "resume or book", "which one", "which do i need", "difference", "book vs", "vs resume", "both"],
    links: [LINK.sample, LINK.startResume],
    source: "/book",
  },

  // Resume Builder
  {
    id: "what-is-resume-builder",
    topic: "resume",
    question: "What is the Resume Builder?",
    answer:
      "A resume builder made for skilled trades. You answer guided questions or upload your old resume, see a free protected preview, and only pay if you like it.",
    keywords: ["resume", "resume builder", "cv", "build a resume", "build my resume", "make a resume", "make my resume", "what is the resume"],
    links: [LINK.startResume, LINK.resumeExamples],
    source: "/resume-builder/start",
  },
  {
    id: "resume-price",
    topic: "resume",
    question: "How much does the Resume Builder cost?",
    answer:
      `${RESUME_PRICE} one time. No subscription, and nothing renews. Building the preview is free.`,
    keywords: ["price", "cost", "how much", "resume price", "subscription", "monthly", "free", "pay", "9.99", "fee"],
    links: [LINK.startResume],
    source: "/resume-builder/refund-policy",
  },
  {
    id: "resume-what-you-get",
    topic: "resume",
    question: `What do I get for ${RESUME_PRICE}?`,
    answer:
      "The watermark comes off, and you get one completed resume and one matching cover letter, each as a clean PDF and an editable Word (DOCX) file. " +
      "You also get up to three AI-assisted corrections shared between the resume and cover letter during the seven-day correction period. Your first cover letter build doesn't use a correction.",
    keywords: ["what do i get", "included", "cover letter", "docx", "word", "pdf", "corrections", "edits", "unlock", "watermark", "include"],
    links: [LINK.startResume, LINK.resumeRefunds],
    source: "/resume-builder/refund-policy",
  },
  {
    id: "resume-email-needed",
    topic: "resume",
    question: "Do I need an email to start a resume?",
    answer:
      "Not for the first four steps: trade, experience, skills and certifications, and target job. We ask for your email when there's work to save, and you sign in with a 6-digit code. There's no password.",
    keywords: ["email", "sign up", "account", "password", "login", "log in", "register", "without email", "code"],
    links: [LINK.startResume],
    source: "/resume-builder/start",
  },
  {
    id: "resume-trades",
    topic: "resume",
    question: "Which trades does the Resume Builder cover?",
    answer: `${TRADE_TRACKS.length} trade lanes: ${TRADE_TRACKS.join("; ")}.`,
    keywords: ["trades", "which trades", "what trades", "hvac", "electrical", "electrician", "plumbing", "welding", "carpentry", "construction", "maintenance", "cdl", "driver", "warehouse", "landscaping", "roofing", "automotive", "diesel", "heavy equipment", "laborer", "my trade"],
    links: [LINK.startResume, LINK.resumeExamples],
    source: "/resume-builder/intake",
  },
  {
    id: "resume-styles",
    topic: "resume",
    question: "What resume styles can I pick?",
    answer:
      `${resumeLooks.length} looks: ${listWords(resumeLooks)}. Switching styles is always free and doesn't use a correction.`,
    keywords: ["style", "styles", "template", "templates", "look", "design", "layout", "format", "color"],
    links: [LINK.startResume],
    source: "/resume-builder/review",
  },
  {
    id: "resume-upload",
    topic: "resume",
    question: "Can I upload my old resume?",
    answer:
      "Yes. After you verify your email, you can upload a PDF or DOCX up to 5 MB. Your original file is read in your browser and isn't stored.",
    keywords: ["upload", "old resume", "existing resume", "import", "my resume", "file", "docx", "pdf"],
    links: [LINK.startResume],
    source: "/resume-builder/intake",
  },
  {
    id: "resume-no-made-up-facts",
    topic: "resume",
    question: "Will it make things up on my resume?",
    answer:
      "No. It works only from what you give it. It matches your real experience to the job you want, but it doesn't add jobs, certifications or skills you didn't enter. Check every fact on your preview before you pay.",
    keywords: ["make up", "make things up", "fake", "lie", "invent", "invent experience", "add experience", "add certifications", "accurate", "true", "honest", "exaggerate", "inflate"],
    links: [LINK.aiDisclosure],
    source: "/resume-builder/ai-disclosure",
  },
  {
    id: "resume-preview",
    topic: "resume",
    question: "What does the free preview show?",
    answer:
      "Your header, summary, skills, certifications, education, job headings and the first bullets. The rest of the resume and most of the cover letter stay blurred until you unlock them.",
    keywords: ["preview", "free preview", "see before", "blurred", "watermark", "try it", "what does the preview"],
    links: [LINK.startResume],
    source: "/resume-builder/review",
  },
  {
    id: "resume-refund",
    topic: "resume",
    question: "Can I get a refund on the resume?",
    answer:
      "A full refund is available if we permanently can't generate or deliver your resume after a fair chance to fix it. Duplicate and unauthorized charges are also reviewed. " +
      "Except where the law requires it, refunds normally aren't given for a change of mind after generation starts, unused corrections, wrong information you entered, a missed correction window, or not getting a job.",
    keywords: ["refund", "money back", "resume refund", "cancel", "charged twice", "duplicate charge", "unauthorized"],
    links: [LINK.resumeRefunds],
    source: "/resume-builder/refund-policy",
  },
  {
    id: "resume-no-guarantee",
    topic: "resume",
    question: "Does the Resume Builder guarantee I get hired?",
    answer:
      "No. A strong resume helps, but no tool can guarantee ATS acceptance, interviews or job offers.",
    keywords: ["guarantee", "hired", "job offer", "interview", "ats", "get a job", "job", "land a job"],
    links: [LINK.aiDisclosure],
    source: "/resume-builder/ai-disclosure",
  },
  {
    id: "resume-ai",
    topic: "resume",
    question: "What AI does the Resume Builder use?",
    answer:
      "Google's Gemini model through Vertex AI. Anthropic's Claude model may be used as a backup. It doesn't verify your employment, credentials, licenses or education, so check your facts.",
    keywords: ["ai", "gemini", "claude", "chatgpt", "model", "artificial intelligence", "robot"],
    links: [LINK.aiDisclosure],
    source: "/resume-builder/ai-disclosure",
  },
  {
    id: "resume-data-retention",
    topic: "resume",
    question: "How long do you keep my resume?",
    answer:
      "Unsaved guest answers stay in your browser for 24 hours. Unpaid drafts are deleted after the seven-day review period plus up to 30 more days. Paid resume files stay available.",
    keywords: ["keep", "stored", "how long", "delete", "saved", "data", "retention", "draft"],
    links: [LINK.privacy],
    source: "/privacy",
  },
  {
    id: "resume-sign-in-help",
    topic: "resume",
    question: "What if my sign-in code or link doesn't arrive?",
    answer:
      "Check spam and promotions. The code expires in 10 minutes and the email link in 20 minutes, and each works once. You can ask for a new one up to 3 times in 15 minutes. Still stuck? Email support.",
    keywords: ["code", "sign in", "magic link", "link", "didn't get", "not working", "expired", "can't log in", "verification", "login"],
    links: [LINK.emailSupport],
    source: "/contact",
  },

  // Free resources and email list
  {
    id: "whats-free",
    topic: "free",
    question: "What's free on the site?",
    answer:
      "The Resource Center, certification and license guides, trade resume examples, the Top 10 Trades guide preview and the 7-page book sample.",
    keywords: ["free", "resources", "guides", "no cost", "certifications", "license", "what's free"],
    links: [LINK.resources, LINK.certifications],
    source: "/resources",
  },
  {
    id: "top-10-trades",
    topic: "free",
    question: "What is the Top 10 Trades guide?",
    answer:
      "A free six-page preview with two trade profiles, power-line work and HVAC, plus national pay context and next steps. Enter your email and it opens on the page.",
    keywords: ["top 10", "top ten", "trades guide", "best trades", "pay", "highest paying", "guide"],
    links: [LINK.topTen],
    source: "/top-10-trades",
  },
  {
    id: "hustl3-news",
    topic: "free",
    question: "What is HUSTL3 News?",
    answer:
      "A planned weekly trade news roundup. It hasn't launched yet. Join the email list to hear when the first edition goes out.",
    keywords: ["news", "newsletter", "hustl3 news", "weekly", "updates", "email list", "subscribe"],
    links: [LINK.join],
    source: "/join",
  },
  {
    id: "confirm-signup",
    topic: "free",
    question: "I signed up. Why do I need to confirm?",
    answer:
      "We send a separate confirmation email. Tap Confirm to join the TRADE HUSTL3 list. Your free sample or guide comes either way.",
    keywords: ["confirm", "confirmation", "confirmation email", "signed up", "double opt in", "didn't get email", "join the list", "subscribe"],
    links: [LINK.join],
    source: "/",
  },

  // Tools
  {
    id: "tools",
    topic: "tools",
    question: "Do you sell tools?",
    answer: toolsAnswer(),
    keywords: ["tools", "tool", "gear", "store", "shop", "buy tools", "toolkit", "multimeter", "gauges", "starter kit"],
    links: [LINK.tools],
    source: "/tools",
  },

  // Help and policies
  {
    id: "contact-support",
    topic: "support",
    question: "How do I contact support?",
    answer:
      "Email support from the address on your account or order. Include your name, the product and what went wrong. We aim to reply within two business days. Never send card numbers or passwords.",
    keywords: ["contact", "support", "help", "email", "phone", "talk to", "human", "person", "problem", "issue", "customer service"],
    links: [LINK.emailSupport, LINK.contact],
    source: "/contact",
  },
  {
    id: "data-deletion",
    topic: "support",
    question: "How do I get my data deleted?",
    answer:
      "Email support with the subject \"Account and data request\" and say if you want access, a correction or deletion. We confirm within 2 business days and finish within 30 days.",
    keywords: ["delete", "deletion", "remove my data", "my data", "privacy", "account", "close account", "gdpr", "ccpa"],
    links: [LINK.dataRequests],
    source: "/data-deletion",
  },
  {
    id: "sell-my-info",
    topic: "support",
    question: "Do you sell my information?",
    answer:
      "No. TRADE HUSTL3 doesn't sell personal information for money. You can turn off optional tracking with the Your Privacy Choices link at the bottom of every page.",
    keywords: ["sell", "information", "privacy", "tracking", "cookies", "personal info"],
    links: [LINK.privacy],
    source: "/privacy",
  },
  {
    id: "age",
    topic: "support",
    question: "How old do I need to be to use the Resume Builder?",
    answer: "You need to be 18 or older to use the Resume Builder.",
    keywords: ["age", "how old", "18", "teen", "under 18", "minor", "high school"],
    links: [LINK.terms],
    source: "/terms",
  },
];

/**
 * Chip set shown when the bot opens, in order. `id` is the stable analytics id:
 * keep it when a label is reworded; change it (and bump HELP_CHIP_SET_VERSION)
 * when a chip is swapped. Review rule: docs/help-bot-chips.md.
 */
export const HELP_CHIP_SET_VERSION = "v1";

export const HELP_QUICK_PICKS: readonly { id: string; label: string; entryId: string }[] = [
  { id: "build_resume", label: "Build my resume", entryId: "what-is-resume-builder" },
  { id: "price", label: `What does ${RESUME_PRICE} get me?`, entryId: "resume-what-you-get" },
  { id: "trust", label: "Will it invent experience?", entryId: "resume-no-made-up-facts" },
  { id: "book_vs_builder", label: "Book or builder: which do I need?", entryId: "book-or-builder" },
  { id: "new_start", label: "I'm new. Where do I start?", entryId: "new-to-the-trades" },
  { id: "order_help", label: "Help with an order", entryId: "contact-support" },
];

/** What the bot says when nothing in the knowledge base matches. */
export const HELP_FALLBACK = {
  answer:
    "Let's get you to the right place. Email support and a real person will reply, usually within two business days. Or start with one of these:",
  links: [LINK.emailSupport, LINK.sample, LINK.startResume] as readonly HelpLink[],
} as const;

export function helpEntry(id: string): HelpEntry | undefined {
  return HELP_ENTRIES.find((entry) => entry.id === id);
}
