import express from "express";
import fs from "fs";
import { createServer } from "http";
import path from "path";
import { fileURLToPath } from "url";
import {
  SETON_SAMPLE_ROUTES,
  setonSampleHtml,
} from "../shared/setonSampleMetadata";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CURRIE_PREVIEW_IMAGE =
  "https://premiumstays.vip/manus-storage/currie-neighbourhood-preview_47e1d179.jpg";
const ARBOUR_LAKE_PREVIEW_IMAGE =
  "https://premiumstays.vip/manus-storage/arbour-lake-hero_ca39e9a5.webp";
const COPPERFIELD_PREVIEW_IMAGE =
  "https://premiumstays.vip/manus-storage/copperfield-02_0a405829.webp";
const NONINDEXED_GUIDE_ROUTES = new Set([
  "/currie-guest-guide",
  "/copperfield-guest-guide",
  "/copperfield-owner",
  "/sample-guest-guide",
  ...SETON_SAMPLE_ROUTES,
]);

type RouteMetadata = {
  title: string;
  description: string;
  url: string;
  ogTitle: string;
  ogDescription: string;
  twitterTitle: string;
  twitterDescription: string;
  image: string;
};

const CALGARY_ROUTE_METADATA: Record<string, RouteMetadata> = {
  "/copperfield": {
    title: "Copperfield Townhome | Near South Health Campus",
    description:
      "A newer furnished three bedroom Copperfield townhome near South Health Campus, Seton, and Southeast Calgary essentials.",
    url: "https://premiumstays.vip/copperfield",
    ogTitle: "Copperfield Townhome | Near South Health Campus",
    ogDescription:
      "A spacious furnished three bedroom townhome with thoughtful finishes, a private entrance, and an easy South Health Campus commute.",
    twitterTitle: "Copperfield Townhome | RoyalSTR",
    twitterDescription:
      "A spacious three bedroom furnished Copperfield townhome near South Health Campus.",
    image: COPPERFIELD_PREVIEW_IMAGE,
  },
  "/copperfield-guest-guide": {
    title: "Copperfield Welcome Guide | RoyalSTR",
    description:
      "Your welcome guide for the Copperfield Townhome in Southeast Calgary: check in, parking, house rules and the neighbourhood.",
    url: "https://premiumstays.vip/copperfield-guest-guide",
    ogTitle: "Copperfield Welcome Guide | RoyalSTR",
    ogDescription:
      "Everything for your stay at the Copperfield Townhome near South Health Campus, in one place.",
    twitterTitle: "Copperfield Welcome Guide | RoyalSTR",
    twitterDescription:
      "Everything for your stay at the Copperfield Townhome, in one place.",
    image: COPPERFIELD_PREVIEW_IMAGE,
  },
  "/investment-overview": {
    title: "Arbour Lake Investment Overview | RoyalSTR",
    description:
      "Investment overview for 111 Arbour Lake Way NW with modeled short term rental strategies, live Calgary comparables, and downloadable analysis files.",
    url: "https://premiumstays.vip/investment-overview",
    ogTitle: "Arbour Lake Investment Overview | RoyalSTR",
    ogDescription:
      "Modeled short term rental strategies, live Calgary comparables, and owner downloads for 111 Arbour Lake Way NW.",
    twitterTitle: "Arbour Lake Investment Overview | RoyalSTR",
    twitterDescription:
      "Modeled short term rental strategies, live Calgary comparables, and owner downloads.",
    image:
      "https://premiumstays.vip/manus-storage/arbour-lake-exterior_ff821718.webp",
  },
  "/arbour-lake": {
    title: "Arbour Lake Calgary Stay | Private Pickleball Court",
    description:
      "A five bedroom Calgary basecamp in Arbour Lake with a private pickleball court, two living setups, and room for groups to settle in.",
    url: "https://premiumstays.vip/arbour-lake",
    ogTitle: "Arbour Lake Calgary Stay | Private Pickleball Court",
    ogDescription:
      "A spacious five bedroom Northwest Calgary stay with a private pickleball court and room for groups to gather.",
    twitterTitle: "Arbour Lake Calgary Stay | RoyalSTR",
    twitterDescription:
      "A spacious Northwest Calgary basecamp with a private pickleball court and room for groups to gather.",
    image: ARBOUR_LAKE_PREVIEW_IMAGE,
  },
  "/calgary-currie": {
    title: "Striking Inner City Condo | Near Stampede & Downtown Calgary",
    description:
      "Experience a striking urban retreat in Currie, Calgary. Air conditioning, secure parking, intentional design, and easy access to downtown Calgary.",
    url: "https://premiumstays.vip/calgary-currie",
    ogTitle: "Striking Inner City Condo | Near Stampede & Downtown Calgary",
    ogDescription:
      "Stay in Currie with air conditioning, secure parking, intentional design, and easy access to downtown Calgary.",
    twitterTitle: "Striking Inner City Condo | RoyalSTR",
    twitterDescription:
      "A considered Currie stay with air conditioning, secure parking, and easy downtown access.",
    image: CURRIE_PREVIEW_IMAGE,
  },
  "/calgary-currie/neighbourhood": {
    title: "Inner-City Calgary Guide | Currie, Marda Loop and the Rockies",
    description:
      "Explore Currie, Marda Loop, downtown Calgary and practical day trips to Canmore, Banff and Lake Louise.",
    url: "https://premiumstays.vip/calgary-currie/neighbourhood",
    ogTitle: "Inner-City Calgary Guide | Currie, Marda Loop and the Rockies",
    ogDescription:
      "Explore Currie, Marda Loop, downtown Calgary and practical day trips to Canmore, Banff and Lake Louise.",
    twitterTitle: "Inner-City Calgary Guide | RoyalSTR",
    twitterDescription:
      "Explore Calgary from Currie, with downtown attractions and Rockies day trips within reach.",
    image: CURRIE_PREVIEW_IMAGE,
  },
};

function replaceTag(html: string, expression: RegExp, replacement: string) {
  return html.replace(expression, replacement);
}

function pageHtmlForRoute(indexHtml: string, route: string) {
  const metadata = CALGARY_ROUTE_METADATA[route];
  if (!metadata) return indexHtml;

  let html = indexHtml;
  html = replaceTag(
    html,
    /<title>[^<]*<\/title>/,
    `<title>${metadata.title}</title>`
  );
  html = replaceTag(
    html,
    /<meta name="description" content="[^"]*"\s*\/>/,
    `<meta name="description" content="${metadata.description}" />`
  );
  html = replaceTag(
    html,
    /<link rel="canonical" href="[^"]*"\s*\/>/,
    `<link rel="canonical" href="${metadata.url}" />`
  );
  html = replaceTag(
    html,
    /<meta property="og:type" content="[^"]*"\s*\/>/,
    '<meta property="og:type" content="website" />'
  );
  html = replaceTag(
    html,
    /<meta property="og:site_name" content="[^"]*"\s*\/>/,
    '<meta property="og:site_name" content="RoyalSTR" />'
  );
  html = replaceTag(
    html,
    /<meta property="og:title" content="[^"]*"\s*\/>/,
    `<meta property="og:title" content="${metadata.ogTitle}" />`
  );
  html = replaceTag(
    html,
    /<meta property="og:description" content="[^"]*"\s*\/>/,
    `<meta property="og:description" content="${metadata.ogDescription}" />`
  );
  html = replaceTag(
    html,
    /<meta property="og:image" content="[^"]*"\s*\/>/,
    `<meta property="og:image" content="${metadata.image}" />`
  );
  html = replaceTag(
    html,
    /<meta property="og:url" content="[^"]*"\s*\/>/,
    `<meta property="og:url" content="${metadata.url}" />`
  );
  html = replaceTag(
    html,
    /<meta name="twitter:card" content="[^"]*"\s*\/>/,
    '<meta name="twitter:card" content="summary_large_image" />'
  );
  html = replaceTag(
    html,
    /<meta name="twitter:title" content="[^"]*"\s*\/>/,
    `<meta name="twitter:title" content="${metadata.twitterTitle}" />`
  );
  html = replaceTag(
    html,
    /<meta name="twitter:description" content="[^"]*"\s*\/>/,
    `<meta name="twitter:description" content="${metadata.twitterDescription}" />`
  );
  html = replaceTag(
    html,
    /<meta name="twitter:image" content="[^"]*"\s*\/>/,
    `<meta name="twitter:image" content="${metadata.image}" />`
  );
  return html;
}

function nonindexedGuideHtml(indexHtml: string) {
  const robots =
    '<meta name="robots" content="noindex, nofollow, noarchive" />';
  if (/<meta name="robots"[^>]*>/i.test(indexHtml)) {
    return indexHtml.replace(/<meta name="robots"[^>]*>/i, robots);
  }
  return indexHtml.replace("</head>", `  ${robots}\n  </head>`);
}

function sampleGuideHtml(indexHtml: string) {
  return nonindexedGuideHtml(indexHtml)
    .replace(
      /<title>[\s\S]*?<\/title>/i,
      "<title>The Seton Social | Concept Welcome Guide</title>"
    )
    .replace(
      /<meta\b[^>]*(?:property="og:[^"]+"|name="twitter:[^"]+")[^>]*>/gi,
      ""
    )
    .replace(/<link\b[^>]*rel="canonical"[^>]*>/gi, "")
    .replace(
      /<script\b[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi,
      ""
    )
    .replace(
      /<meta name="description"[^>]*>/i,
      '<meta name="description" content="Presentation sample welcome guide for 19826 45 St SE, Calgary. Not live stay instructions." />'
    )
    .replace(/<meta name="keywords"[^>]*>/i, "");
}

async function startServer() {
  const app = express();
  const server = createServer(app);

  // Serve static files from dist/public in production
  const staticPath =
    process.env.NODE_ENV === "production"
      ? path.resolve(__dirname, "public")
      : path.resolve(__dirname, "..", "dist", "public");

  // Let the route handler below serve clean listing URLs without an automatic trailing-slash redirect.
  // This keeps crawler-visible metadata available at the canonical path.
  app.use(express.static(staticPath, { redirect: false }));

  // Additive standalone directory; no existing listing or guest-access route changes.
  app.get(["/page-hub", "/page-hub/"], (_req, res) => {
    res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
    res.sendFile(path.join(staticPath, "page-hub", "index.html"));
  });

  app.get(["/portfolio-investment", "/portfolio-investment/"], (_req, res) => {
    res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
    res.sendFile(path.join(staticPath, "portfolio-investment", "index.html"));
  });

  // Return crawler-visible route metadata for the public Calgary pages, then let React hydrate normally.
  app.get("*", (req, res) => {
    const route = req.path.length > 1 ? req.path.replace(/\/$/, "") : "/";
    const indexHtml = fs.readFileSync(
      path.join(staticPath, "index.html"),
      "utf8"
    );
    const html = SETON_SAMPLE_ROUTES.includes(route)
      ? setonSampleHtml(nonindexedGuideHtml(indexHtml), route)
      : route === "/sample-guest-guide"
        ? sampleGuideHtml(indexHtml)
        : route === "/copperfield-guest-guide"
          ? nonindexedGuideHtml(pageHtmlForRoute(indexHtml, route))
          : NONINDEXED_GUIDE_ROUTES.has(route)
            ? nonindexedGuideHtml(indexHtml)
            : pageHtmlForRoute(indexHtml, route);
    res.type("html").send(html);
  });

  const port = process.env.PORT || 3000;

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
}

startServer().catch(console.error);
