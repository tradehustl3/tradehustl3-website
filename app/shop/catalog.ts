import { AMAZON_PAPERBACK, DIRECT_EBOOK, TEACHERS_GUIDE } from "../book/editions";
import type { ToolName } from "../tool-silhouettes";
import { TOOL_GUIDES } from "../tools/catalog";

export type ShopCategory = "all" | "books" | "tools" | "career";

export type ShopItem = {
  id: string;
  title: string;
  category: Exclude<ShopCategory, "all">;
  label: string;
  description: string;
  href: string;
  action: string;
  seller: string;
  delivery: string;
  price?: string;
  priceNote: string;
  image?: { src: string; width: number; height: number; alt: string };
  icon?: ToolName;
  keywords: readonly string[];
  affiliate?: boolean;
};

export const SHOP_CATEGORIES = [
  { id: "all", label: "Everything" },
  { id: "books", label: "Books & guides" },
  { id: "tools", label: "Trade tools" },
  { id: "career", label: "Career tools" },
] as const satisfies readonly { id: ShopCategory; label: string }[];

const bookCover = {
  src: "/optimized/book-cover-v4.webp", width: 1000, height: 1600,
  alt: "TRADE HUSTL3: Built by Hustle, Backed by Trades, by Zachary Ellis",
};

// Tool cards lead to our own editorial guides until approved shopping links exist.
export const SHOP_ITEMS: readonly ShopItem[] = [
  {
    id: "trade-hustl3-paperback", title: "TRADE HUSTL3", category: "books",
    label: "The original book", description: "Explore trade careers, training, credentials, and a practical plan for your next move.",
    href: AMAZON_PAPERBACK.url, action: "Buy paperback on Amazon", seller: "Amazon",
    delivery: "Print book · Amazon handles shipping and returns", price: AMAZON_PAPERBACK.price,
    priceNote: "Paperback · see Amazon for current price", image: bookCover,
    keywords: ["book", "paperback", "trades", "career", "student", "apprentice", "Zachary Ellis"],
  },
  {
    id: "teachers-guide", title: "TRADE HUSTL3 Teacher’s Guide", category: "books",
    label: "For educators", description: "The printed teaching companion for classrooms, schools, and workforce programs.",
    href: TEACHERS_GUIDE.url, action: "View guide on Amazon", seller: "Amazon",
    delivery: "Print companion · purchase through Amazon", priceNote: "See Amazon for current price",
    image: { src: "/optimized/teachers-guide-cover-v1.webp", width: 850, height: 1100, alt: "TRADE HUSTL3 Teacher’s Guide paperback cover" },
    keywords: ["teacher", "school", "classroom", "educator", "workforce", "program", "guide", "instructor"],
  },
  {
    id: "direct-ebook", title: "TRADE HUSTL3 Digital Book", category: "books",
    label: "Read on your device", description: "Get the book as a protected PDF, with a personal download link emailed after successful payment.",
    href: DIRECT_EBOOK.url, action: "Buy the PDF book", seller: "TRADE HUSTL3",
    delivery: "Digital PDF · emailed after payment", price: DIRECT_EBOOK.price,
    priceNote: "One-time purchase · personal-use license", image: bookCover,
    keywords: ["ebook", "e-book", "pdf", "digital", "download", "book", "phone", "tablet"],
  },
  {
    id: "resume-builder", title: "Trade Resume Builder", category: "career",
    label: "Preview before you pay", description: "Turn your real skills, training, and experience into a trade resume and matching cover letter.",
    href: "/resume-builder/start", action: "Start my free preview", seller: "TRADE HUSTL3",
    delivery: "PDF + editable DOCX after unlock", price: "9.99",
    priceNote: "One-time unlock · free watermarked preview", icon: "multimeter",
    keywords: ["resume", "cv", "cover letter", "job", "career", "application", "pdf", "docx"],
  },
  ...TOOL_GUIDES.map((guide): ShopItem => ({
    id: guide.id, title: guide.title, category: "tools", label: "Free tool guide",
    description: guide.description, href: "/tools#" + guide.id,
    action: "Read the tool guide", seller: "TRADE HUSTL3",
    delivery: "Planning checklist · tool purchases are not available yet",
    priceNote: "Free checklist and buying considerations", icon: guide.icon, keywords: guide.keywords,
  })),
];

export function shopCategory(value?: string): ShopCategory {
  return SHOP_CATEGORIES.some((category) => category.id === value) ? value as ShopCategory : "all";
}

export function filterShopItems(category: ShopCategory, query = "", items = SHOP_ITEMS): readonly ShopItem[] {
  const terms = query.toLocaleLowerCase("en-US").trim().split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    if (category !== "all" && item.category !== category) return false;
    const text = [item.title, item.label, item.description, ...item.keywords].join(" ").toLocaleLowerCase("en-US");
    return terms.every((term) => text.includes(term));
  });
}

export function shopLinkRel(item: ShopItem): string | undefined {
  if (!item.href.startsWith("https://")) return undefined;
  return item.affiliate ? "noopener noreferrer sponsored" : "noopener noreferrer";
}
