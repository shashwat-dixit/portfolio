import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import satori from "satori";
import { Resvg } from "@resvg/resvg-js";
import { DATA } from "@/data/resume";
import { CONFIG } from "@/data/config";

// Share cards (approach doc D1): one design for every page, in the site's light palette.
// The colours are the sRGB values of the tokens in styles/site/tokens.css (satori has no oklch).
const COLOR = {
  paper: "#f7f3eb", // --color-paper
  ink: "#161f32", // --color-ink
  ink2: "#2d3548", // --color-ink-2
  muted: "#535b6c", // --color-muted
  accent: "#e75623", // --color-accent
  onBandMuted: "#c3c7d3",
};

export type OgCard =
  | { kind: "home" }
  | { kind: "index"; title: string; description?: string; eyebrow?: string }
  | { kind: "post"; title: string; description?: string; meta?: string; author?: string };

const OG_WIDTH = 1200;
const OG_HEIGHT = 630;
const OG_SCALE = 2;
const FONT = "Libre Franklin";

function resolvePublicFile(rel: string): string | null {
  const cwd = process.cwd();
  const candidates = [join(cwd, "public", rel), join(cwd, "dist", "client", rel), join(cwd, "client", rel)];
  return candidates.find((path) => existsSync(path)) ?? null;
}

type Font = { name: string; data: Buffer; weight: 400 | 700 | 800; style: "normal" };
let fonts: Font[] | null | undefined;
let avatarDataUri: string | null | undefined;

function loadFonts(): Font[] {
  if (fonts) return fonts;
  if (fonts === null) throw new Error("OG fonts missing");
  const loaded: Font[] = [];
  for (const weight of [400, 700, 800] as const) {
    const path = resolvePublicFile(`fonts/LibreFranklin-${weight}.woff`);
    if (!path) {
      fonts = null;
      throw new Error("OG fonts missing");
    }
    loaded.push({ name: FONT, data: readFileSync(path), weight, style: "normal" });
  }
  fonts = loaded;
  return fonts;
}

function loadAvatarDataUri(): string | null {
  if (avatarDataUri !== undefined) return avatarDataUri;
  const avatarPath = resolvePublicFile("avatar.jpg");
  avatarDataUri = avatarPath ? `data:image/jpeg;base64,${readFileSync(avatarPath).toString("base64")}` : null;
  return avatarDataUri;
}

function siteHost(): string {
  return CONFIG.site.url.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

/** The latin subset has no U+2011 (non-breaking hyphen) glyph; satori would draw a box. */
export function cardText(text: string): string {
  return text.replace(/‑/g, "-").replace(/\s+/g, " ").trim();
}

type OgNode = { type: string; props: Record<string, unknown> & { children?: unknown } };
type OgChild = OgNode | string | null | false | undefined;
type Style = Record<string, string | number>;

// Builds the element objects satori reads, the same shape React.createElement gives.
// Every box is a flex box, as satori requires for elements with more than one child.
function box(style: Style, ...children: OgChild[]): OgNode {
  const kept = children.filter((c) => c != null && c !== false);
  const props: OgNode["props"] = { style: { display: "flex", ...style } };
  if (kept.length === 1) props.children = kept[0];
  else if (kept.length > 1) props.children = kept;
  return { type: "div", props };
}

// A text block that can clamp to N lines (`lineClamp` needs display: block).
function text(style: Style, value: string): OgNode {
  return { type: "div", props: { style: { display: "block", ...style }, children: cardText(value) } };
}

function band(author: string, avatar: string | null): OgNode {
  return box(
    { alignItems: "center", justifyContent: "space-between", backgroundColor: COLOR.ink, padding: "0 72px", height: 104 },
    box(
      { alignItems: "center", gap: 18 },
      avatar
        ? {
            type: "img",
            props: {
              src: avatar,
              width: 56,
              height: 56,
              style: { width: 56, height: 56, borderRadius: 9999, objectFit: "cover", border: `2px solid ${COLOR.paper}` },
            },
          }
        : null,
      box({ fontSize: 26, fontWeight: 800, color: COLOR.paper }, author),
    ),
    box({ fontSize: 24, fontWeight: 700, color: COLOR.onBandMuted }, siteHost()),
  );
}

// "Blog" with the accent underline the site uses for its back link.
function eyebrow(label: string): OgNode {
  return box(
    { flexDirection: "column", alignItems: "stretch", alignSelf: "flex-start" },
    box({ fontSize: 26, fontWeight: 700, color: COLOR.ink, paddingBottom: 6 }, label),
    box({ height: 4, backgroundColor: COLOR.accent }),
  );
}

function shell(center: boolean, author: string, avatar: string | null, ...body: OgChild[]): OgNode {
  return box(
    { flexDirection: "column", width: "100%", height: "100%", backgroundColor: COLOR.paper, fontFamily: FONT },
    box(
      { flexDirection: "column", flexGrow: 1, padding: "56px 72px 40px", gap: 20, justifyContent: center ? "center" : "flex-start" },
      ...body,
    ),
    band(author, avatar),
  );
}

const title = (value: string, size: number) =>
  text({ fontSize: size, fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1.04, color: COLOR.ink, lineClamp: 3 }, value);

const lede = (value: string | undefined) =>
  value?.trim() ? text({ fontSize: 29, lineHeight: 1.35, color: COLOR.ink2, lineClamp: 2, maxWidth: 1000 }, value) : null;

export function ogCard(card: OgCard, avatar: string | null): OgNode {
  if (card.kind === "home") {
    return shell(
      true,
      DATA.name,
      avatar,
      box(
        { flexDirection: "column", fontSize: 150, fontWeight: 800, letterSpacing: "-0.04em", lineHeight: 0.92, color: COLOR.ink },
        box({}, DATA.hero.greeting),
        box({}, DATA.hero.name),
      ),
      text({ fontSize: 32, lineHeight: 1.35, color: COLOR.ink2, marginTop: 12, maxWidth: 1000, lineClamp: 2 }, DATA.hero.lead),
    );
  }
  if (card.kind === "index") {
    return shell(true, DATA.name, avatar, eyebrow(card.eyebrow ?? "Blog"), title(card.title, 84), lede(card.description));
  }
  return shell(
    false,
    card.author || DATA.name,
    avatar,
    eyebrow("Blog"),
    card.meta ? box({ fontSize: 24, fontWeight: 700, color: COLOR.muted, marginTop: 8 }, card.meta) : null,
    title(card.title, 64),
    lede(card.description),
  );
}

export async function renderOgImage(card: OgCard): Promise<Uint8Array> {
  const svg = await satori(ogCard(card, loadAvatarDataUri()) as Parameters<typeof satori>[0], {
    width: OG_WIDTH,
    height: OG_HEIGHT,
    fonts: loadFonts(),
  });
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: OG_WIDTH * OG_SCALE },
    font: { loadSystemFonts: false },
  });
  return resvg.render().asPng();
}

export function pngResponse(png: Uint8Array, cache = true): Response {
  return new Response(Buffer.from(png), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": cache ? "public, max-age=86400, stale-while-revalidate=604800" : "no-store",
    },
  });
}

/**
 * The home card, for an image route that failed. `no-store`, so an app that scrapes during an API
 * outage does not keep the wrong card under the versioned URL (approach doc D3, R3).
 * `/og.png` is prerendered at build, so it is in dist/client. In `astro dev` it is not: render it.
 */
export async function fallbackOgResponse(): Promise<Response> {
  const path = resolvePublicFile("og.png");
  if (path) return pngResponse(readFileSync(path), false);
  try {
    return pngResponse(await renderOgImage({ kind: "home" }), false);
  } catch {
    return new Response("OG image unavailable", { status: 500 });
  }
}
