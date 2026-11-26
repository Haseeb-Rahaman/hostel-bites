export interface ParsedMenuItem {
  name: string;
  category: string;
  buying_cost: number;
  selling_price: number;
  stock_quantity: number;
  low_stock_threshold: number;
  hasExplicitPrice: boolean;
  hasExplicitStock: boolean;
}

const BULLET_LINE_RE = /^\s*(?:[*•●▪▫‣\-–—+]|\d+[.)]|✅|✔|☑|🔸|🔹|👉|🍔|🍜|🥤|🍫)\s+(.+)$/u;

const IGNORE_LINE_RE =
  /^(?:r\.?\s*no\.?|room\b|block\b|hostel\b|contact\b|ph(?:one)?\b|mob(?:ile)?\b|whatsapp\b|upi\b|note\s*:|p\.?s\.?\s*:|timings?\s*:|delivery\b|pickup\b|edited\b|night snacks\b|snacks available\b|available snacks\b|today'?s menu\b|menu\b|available now\b)/i;

const TIMESTAMP_OR_PHONE_RE =
  /^(?:\+?\d[\d\s\-()]{6,}|\d{1,2}:\d{2}\s*(?:am|pm)?|edited\s+\d{1,2}:\d{2}\s*(?:am|pm)?|\[\d{1,2}\/\d{1,2}.*\])$/i;

export function guessCategorySlug(name: string): string {
  const n = name.toLowerCase();
  if (/(maggi|noodle|yippee|ramen|pasta|macaroni)/i.test(n)) return 'maggi';
  if (/(pepsi|coke|cola|sprite|fanta|mirinda|dew|frooti|maaza|slice|appy|juice|coffee|chai|tea|soda|red\s*bull|monster|sting|lassi|shake|drink|water)/i.test(n)) {
    return 'drinks';
  }
  if (/(munch|kitkat|dairy\s*milk|silk|perk|5\s*star|five\s*star|snickers|mars|twix|bounty|ferrero|choc|brownie|gem)/i.test(n)) {
    return 'chocolates';
  }
  if (/(lay'?s|kurkure|chips|bingo|dorito|nacho|pringle|biscuit|cookie|jim\s*jam|oreo|bourbon|hide|parle|good\s*day|krack|namkeen|bhujia|popcorn|makhana|puff)/i.test(n)) {
    return 'snacks';
  }
  if (/(sandwich|burger|roll|wrap|momo|fries|toast|samosa|patty|cutlet|frankie|bread)/i.test(n)) {
    return 'quick-bites';
  }
  return 'other-food';
}

function cleanWhatsappTokens(rawLine: string): string {
  return rawLine
    .replace(/\bedited\s+\d{1,2}:\d{2}\s*(?:am|pm)?\s*$/i, '')
    .replace(/\s+\d{1,2}:\d{2}\s*(?:am|pm)\s*$/i, '')
    .replace(/^\*(.+)\*$/, '$1')
    .replace(/^_(.+)_$/, '$1')
    .replace(/^~(.+)~$/, '$1')
    .trim();
}

function extractInlineMetrics(
  text: string,
  defaults: { sellingPrice: number; buyingCost: number; stockQuantity: number }
): {
  name: string;
  selling_price: number;
  buying_cost: number;
  stock_quantity: number;
  hasExplicitPrice: boolean;
  hasExplicitStock: boolean;
} {
  let working = text.trim();
  let sellingPrice = defaults.sellingPrice;
  let stockQuantity = defaults.stockQuantity;
  let hasExplicitPrice = false;
  let hasExplicitStock = false;

  // Match optional stock markers like "(10)", "(x15)", "x15", "qty 12", "12 pcs"
  const stockMatch = working.match(
    /(?:\(\s*(?:qty\s*[:=]?\s*|x\s*)?(\d{1,4})\s*(?:pcs?|packs?|units?)?\s*\)|\b(?:qty\s*[:=]?\s*|x\s*)(\d{1,4})\b|\b(\d{1,4})\s*(?:pcs?|packs?|left)\b)/i
  );
  if (stockMatch) {
    const qtyVal = Number(stockMatch[1] || stockMatch[2] || stockMatch[3]);
    if (Number.isInteger(qtyVal) && qtyVal >= 0 && qtyVal <= 5000) {
      stockQuantity = qtyVal;
      hasExplicitStock = true;
      working = working.replace(stockMatch[0], ' ').trim();
    }
  }

  // Match optional price markers like "₹25", "Rs 25", "Rs. 25", "@ 25", "- 25"
  const priceMatch = working.match(
    /(?:[-–—:@=]\s*(?:₹|rs\.?\s*)?|(?:₹|rs\.?\s*))(\d+(?:\.\d{1,2})?)\s*$/i
  );
  if (priceMatch) {
    const parsedPrice = Number(priceMatch[1]);
    if (!Number.isNaN(parsedPrice) && parsedPrice >= 0 && parsedPrice <= 10_000) {
      sellingPrice = parsedPrice;
      hasExplicitPrice = true;
      working = working.slice(0, working.length - priceMatch[0].length).trim();
    }
  }

  const cleanedName = working.replace(/[-–—:|]+$/, '').trim();
  const buyingCost = hasExplicitPrice
    ? Math.min(defaults.buyingCost, sellingPrice)
    : defaults.buyingCost;

  return {
    name: cleanedName,
    selling_price: sellingPrice,
    buying_cost: buyingCost,
    stock_quantity: stockQuantity,
    hasExplicitPrice,
    hasExplicitStock,
  };
}

export function parseWhatsappMenuText(
  rawText: string,
  options?: {
    defaultSellingPrice?: number;
    defaultBuyingCost?: number;
    defaultStock?: number;
  }
): ParsedMenuItem[] {
  const defaults = {
    sellingPrice: options?.defaultSellingPrice ?? 20,
    buyingCost: options?.defaultBuyingCost ?? 14,
    stockQuantity: options?.defaultStock ?? 10,
  };

  const lines = rawText
    .split(/\r?\n/)
    .map((l) => cleanWhatsappTokens(l))
    .filter(Boolean);

  if (lines.length === 0) return [];

  const bulletCandidates: string[] = [];
  const plainCandidates: string[] = [];

  for (const line of lines) {
    if (TIMESTAMP_OR_PHONE_RE.test(line)) continue;
    const bulletMatch = line.match(BULLET_LINE_RE);
    if (bulletMatch) {
      const inner = cleanWhatsappTokens(bulletMatch[1]);
      if (inner && !IGNORE_LINE_RE.test(inner) && !TIMESTAMP_OR_PHONE_RE.test(inner)) {
        bulletCandidates.push(inner);
      }
      continue;
    }
    if (!IGNORE_LINE_RE.test(line)) {
      plainCandidates.push(line);
    }
  }

  // If WhatsApp-style bullets exist, ignore surrounding sender names/chatter lines
  const sourceLines = bulletCandidates.length > 0 ? bulletCandidates : plainCandidates;
  const seen = new Set<string>();
  const parsed: ParsedMenuItem[] = [];

  for (const candidate of sourceLines) {
    const extracted = extractInlineMetrics(candidate, defaults);
    if (extracted.name.length < 2) continue;
    const key = extracted.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    parsed.push({
      name: extracted.name,
      category: guessCategorySlug(extracted.name),
      buying_cost: extracted.buying_cost,
      selling_price: extracted.selling_price,
      stock_quantity: extracted.stock_quantity,
      low_stock_threshold: 5,
      hasExplicitPrice: extracted.hasExplicitPrice,
      hasExplicitStock: extracted.hasExplicitStock,
    });
  }

  return parsed;
}

