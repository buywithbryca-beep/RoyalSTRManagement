import { jsxLocPlugin } from "@builder.io/vite-plugin-jsx-loc";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";
import { defineConfig, type Plugin, type ViteDevServer } from "vite";
import { vitePluginManusRuntime } from "vite-plugin-manus-runtime";
import {
  SETON_SAMPLE_ROUTES,
  setonSampleHtml,
} from "./shared/setonSampleMetadata";

// =============================================================================
// Manus Debug Collector - Vite Plugin
// Writes browser logs directly to files, trimmed when exceeding size limit
// =============================================================================

const PROJECT_ROOT = import.meta.dirname;
const LOG_DIR = path.join(PROJECT_ROOT, ".manus-logs");
const MAX_LOG_SIZE_BYTES = 1 * 1024 * 1024; // 1MB per log file
const TRIM_TARGET_BYTES = Math.floor(MAX_LOG_SIZE_BYTES * 0.6); // Trim to 60% to avoid constant re-trimming

type CalgaryShareMetadata = {
  title: string;
  description: string;
  url: string;
  ogTitle: string;
  ogDescription: string;
  twitterTitle: string;
  twitterDescription: string;
  image: string;
};

const CURRIE_SOCIAL_IMAGE =
  "https://premiumstays.vip/manus-storage/currie-neighbourhood-preview_47e1d179.jpg";
const ARBOUR_LAKE_SOCIAL_IMAGE =
  "https://premiumstays.vip/manus-storage/arbour-lake-hero_ca39e9a5.webp";
const COPPERFIELD_SOCIAL_IMAGE =
  "https://premiumstays.vip/manus-storage/copperfield-02_0a405829.webp";
const NONINDEXED_GUIDE_ROUTES = [
  "/currie-guest-guide",
  "/copperfield-guest-guide",
  "/copperfield-owner",
  "/sample-guest-guide",
  ...SETON_SAMPLE_ROUTES,
];

const CALGARY_SHARE_PAGES: Record<string, CalgaryShareMetadata> = {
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
    image: COPPERFIELD_SOCIAL_IMAGE,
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
    image: COPPERFIELD_SOCIAL_IMAGE,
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
    image: ARBOUR_LAKE_SOCIAL_IMAGE,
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
    image: ARBOUR_LAKE_SOCIAL_IMAGE,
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
    image: CURRIE_SOCIAL_IMAGE,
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
    image: CURRIE_SOCIAL_IMAGE,
  },
};

function setStaticSharingTag(html: string, expression: RegExp, tag: string) {
  return html.replace(expression, tag);
}

function staticCalgaryHtml(baseHtml: string, metadata: CalgaryShareMetadata) {
  let html = baseHtml;
  html = setStaticSharingTag(
    html,
    /<title>[^<]*<\/title>/,
    `<title>${metadata.title}</title>`
  );
  html = setStaticSharingTag(
    html,
    /<meta name="description" content="[^"]*"\s*\/>/,
    `<meta name="description" content="${metadata.description}" />`
  );
  html = setStaticSharingTag(
    html,
    /<link rel="canonical" href="[^"]*"\s*\/>/,
    `<link rel="canonical" href="${metadata.url}" />`
  );
  html = setStaticSharingTag(
    html,
    /<meta property="og:title" content="[^"]*"\s*\/>/,
    `<meta property="og:title" content="${metadata.ogTitle}" />`
  );
  html = setStaticSharingTag(
    html,
    /<meta property="og:description" content="[^"]*"\s*\/>/,
    `<meta property="og:description" content="${metadata.ogDescription}" />`
  );
  html = setStaticSharingTag(
    html,
    /<meta property="og:image" content="[^"]*"\s*\/>/,
    `<meta property="og:image" content="${metadata.image}" />`
  );
  html = setStaticSharingTag(
    html,
    /<meta property="og:url" content="[^"]*"\s*\/>/,
    `<meta property="og:url" content="${metadata.url}" />`
  );
  html = setStaticSharingTag(
    html,
    /<meta name="twitter:card" content="[^"]*"\s*\/>/,
    '<meta name="twitter:card" content="summary_large_image" />'
  );
  html = setStaticSharingTag(
    html,
    /<meta name="twitter:title" content="[^"]*"\s*\/>/,
    `<meta name="twitter:title" content="${metadata.twitterTitle}" />`
  );
  html = setStaticSharingTag(
    html,
    /<meta name="twitter:description" content="[^"]*"\s*\/>/,
    `<meta name="twitter:description" content="${metadata.twitterDescription}" />`
  );
  html = setStaticSharingTag(
    html,
    /<meta name="twitter:image" content="[^"]*"\s*\/>/,
    `<meta name="twitter:image" content="${metadata.image}" />`
  );
  return html;
}

function staticNonindexedGuideHtml(baseHtml: string) {
  const robots =
    '<meta name="robots" content="noindex, nofollow, noarchive" />';
  if (/<meta name="robots"[^>]*>/i.test(baseHtml)) {
    return baseHtml.replace(/<meta name="robots"[^>]*>/i, robots);
  }
  return baseHtml.replace("</head>", `  ${robots}\n  </head>`);
}

function staticSampleGuideHtml(baseHtml: string) {
  return staticNonindexedGuideHtml(baseHtml)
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

/**
 * Social crawlers do not execute React. Emit fully built HTML documents at the Calgary
 * paths so WhatsApp, iMessage, and link debuggers receive the correct tags at request time.
 */
function vitePluginStaticCalgarySharing(): Plugin {
  return {
    name: "static-calgary-sharing-documents",
    closeBundle() {
      const outputDirectory = path.join(PROJECT_ROOT, "dist", "public");
      const baseHtmlPath = path.join(outputDirectory, "index.html");
      if (!fs.existsSync(baseHtmlPath)) return;
      const baseHtml = fs.readFileSync(baseHtmlPath, "utf8");

      Object.entries(CALGARY_SHARE_PAGES).forEach(([route, metadata]) => {
        const routeDirectory = path.join(
          outputDirectory,
          route.replace(/^\//, "")
        );
        fs.mkdirSync(routeDirectory, { recursive: true });
        fs.writeFileSync(
          path.join(routeDirectory, "index.html"),
          staticCalgaryHtml(baseHtml, metadata),
          "utf8"
        );
      });

      NONINDEXED_GUIDE_ROUTES.forEach(route => {
        const routeDirectory = path.join(
          outputDirectory,
          route.replace(/^\//, "")
        );
        fs.mkdirSync(routeDirectory, { recursive: true });
        fs.writeFileSync(
          path.join(routeDirectory, "index.html"),
          SETON_SAMPLE_ROUTES.includes(route)
            ? setonSampleHtml(staticNonindexedGuideHtml(baseHtml), route)
            : route === "/sample-guest-guide"
              ? staticSampleGuideHtml(baseHtml)
              : route === "/copperfield-guest-guide"
                ? staticNonindexedGuideHtml(
                    staticCalgaryHtml(baseHtml, CALGARY_SHARE_PAGES[route])
                  )
                : staticNonindexedGuideHtml(baseHtml),
          "utf8"
        );
      });
    },
  };
}

function vitePluginRoyalStrPageHub(): Plugin {
  const source = path.join(PROJECT_ROOT, "page-hub", "index.html");
  return {
    name: "royal-str-page-hub",
    configureServer(server: ViteDevServer) {
      server.middlewares.use((req, res, next) => {
        const route = (req.url || "").split("?")[0];
        if (
          !["/page-hub", "/page-hub/", "/page-hub/index.html"].includes(route)
        )
          return next();
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
        res.end(fs.readFileSync(source, "utf8"));
      });
    },
    closeBundle() {
      const output = path.join(PROJECT_ROOT, "dist", "public", "page-hub");
      fs.mkdirSync(output, { recursive: true });
      fs.copyFileSync(source, path.join(output, "index.html"));
    },
  };
}

function vitePluginRoyalStrPortfolio(): Plugin {
  const source = path.join(PROJECT_ROOT, "portfolio-investment", "index.html");
  return {
    name: "royal-str-portfolio-investment",
    configureServer(server: ViteDevServer) {
      server.middlewares.use((req, res, next) => {
        const route = (req.url || "").split("?")[0];
        if (
          ![
            "/portfolio-investment",
            "/portfolio-investment/",
            "/portfolio-investment/index.html",
          ].includes(route)
        )
          return next();
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
        res.end(fs.readFileSync(source, "utf8"));
      });
    },
    closeBundle() {
      const output = path.join(
        PROJECT_ROOT,
        "dist",
        "public",
        "portfolio-investment"
      );
      fs.mkdirSync(output, { recursive: true });
      fs.copyFileSync(source, path.join(output, "index.html"));
    },
  };
}

type LogSource = "browserConsole" | "networkRequests" | "sessionReplay";

function ensureLogDir() {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
}

function trimLogFile(logPath: string, maxSize: number) {
  try {
    if (!fs.existsSync(logPath) || fs.statSync(logPath).size <= maxSize) {
      return;
    }

    const lines = fs.readFileSync(logPath, "utf-8").split("\n");
    const keptLines: string[] = [];
    let keptBytes = 0;

    // Keep newest lines (from end) that fit within 60% of maxSize
    const targetSize = TRIM_TARGET_BYTES;
    for (let i = lines.length - 1; i >= 0; i--) {
      const lineBytes = Buffer.byteLength(`${lines[i]}\n`, "utf-8");
      if (keptBytes + lineBytes > targetSize) break;
      keptLines.unshift(lines[i]);
      keptBytes += lineBytes;
    }

    fs.writeFileSync(logPath, keptLines.join("\n"), "utf-8");
  } catch {
    /* ignore trim errors */
  }
}

function writeToLogFile(source: LogSource, entries: unknown[]) {
  if (entries.length === 0) return;

  ensureLogDir();
  const logPath = path.join(LOG_DIR, `${source}.log`);

  // Format entries with timestamps
  const lines = entries.map(entry => {
    const ts = new Date().toISOString();
    return `[${ts}] ${JSON.stringify(entry)}`;
  });

  // Append to log file
  fs.appendFileSync(logPath, `${lines.join("\n")}\n`, "utf-8");

  // Trim if exceeds max size
  trimLogFile(logPath, MAX_LOG_SIZE_BYTES);
}

/**
 * Vite plugin to collect browser debug logs
 * - POST /__manus__/logs: Browser sends logs, written directly to files
 * - Files: browserConsole.log, networkRequests.log, sessionReplay.log
 * - Auto-trimmed when exceeding 1MB (keeps newest entries)
 */
function vitePluginManusDebugCollector(): Plugin {
  return {
    name: "manus-debug-collector",

    transformIndexHtml(html) {
      if (process.env.NODE_ENV === "production") {
        return html;
      }
      return {
        html,
        tags: [
          {
            tag: "script",
            attrs: {
              src: "/__manus__/debug-collector.js",
              defer: true,
            },
            injectTo: "head",
          },
        ],
      };
    },

    configureServer(server: ViteDevServer) {
      // POST /__manus__/logs: Browser sends logs (written directly to files)
      server.middlewares.use("/__manus__/logs", (req, res, next) => {
        if (req.method !== "POST") {
          return next();
        }

        const handlePayload = (payload: any) => {
          // Write logs directly to files
          if (payload.consoleLogs?.length > 0) {
            writeToLogFile("browserConsole", payload.consoleLogs);
          }
          if (payload.networkRequests?.length > 0) {
            writeToLogFile("networkRequests", payload.networkRequests);
          }
          if (payload.sessionEvents?.length > 0) {
            writeToLogFile("sessionReplay", payload.sessionEvents);
          }

          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ success: true }));
        };

        const reqBody = (req as { body?: unknown }).body;
        if (reqBody && typeof reqBody === "object") {
          try {
            handlePayload(reqBody);
          } catch (e) {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: false, error: String(e) }));
          }
          return;
        }

        let body = "";
        req.on("data", chunk => {
          body += chunk.toString();
        });

        req.on("end", () => {
          try {
            const payload = JSON.parse(body);
            handlePayload(payload);
          } catch (e) {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: false, error: String(e) }));
          }
        });
      });
    },
  };
}

function vitePluginStorageProxy(): Plugin {
  return {
    name: "manus-storage-proxy",
    configureServer(server: ViteDevServer) {
      server.middlewares.use("/manus-storage", async (req, res) => {
        const key = req.url?.replace(/^\//, "");
        if (!key) {
          res.writeHead(400, { "Content-Type": "text/plain" });
          res.end("Missing storage key");
          return;
        }

        const forgeBaseUrl = (process.env.BUILT_IN_FORGE_API_URL || "").replace(
          /\/+$/,
          ""
        );
        const forgeKey = process.env.BUILT_IN_FORGE_API_KEY;

        if (!forgeBaseUrl || !forgeKey) {
          res.writeHead(500, { "Content-Type": "text/plain" });
          res.end("Storage proxy not configured");
          return;
        }

        try {
          const forgeUrl = new URL(
            "v1/storage/presign/get",
            forgeBaseUrl + "/"
          );
          forgeUrl.searchParams.set("path", key);

          const forgeResp = await fetch(forgeUrl, {
            headers: { Authorization: `Bearer ${forgeKey}` },
          });

          if (!forgeResp.ok) {
            res.writeHead(502, { "Content-Type": "text/plain" });
            res.end("Storage backend error");
            return;
          }

          const { url } = (await forgeResp.json()) as { url: string };
          if (!url) {
            res.writeHead(502, { "Content-Type": "text/plain" });
            res.end("Empty signed URL");
            return;
          }

          res.writeHead(307, { Location: url, "Cache-Control": "no-store" });
          res.end();
        } catch {
          res.writeHead(502, { "Content-Type": "text/plain" });
          res.end("Storage proxy error");
        }
      });
    },
  };
}

const plugins = [
  react(),
  tailwindcss(),
  jsxLocPlugin(),
  vitePluginManusRuntime(),
  vitePluginManusDebugCollector(),
  vitePluginStorageProxy(),
  vitePluginStaticCalgarySharing(),
  vitePluginRoyalStrPageHub(),
  vitePluginRoyalStrPortfolio(),
];

export default defineConfig({
  plugins,
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
      "@assets": path.resolve(import.meta.dirname, "attached_assets"),
    },
  },
  envDir: path.resolve(import.meta.dirname),
  root: path.resolve(import.meta.dirname, "client"),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
  },
  server: {
    port: 3000,
    strictPort: false, // Will find next available port if 3000 is busy
    host: true,
    allowedHosts: [
      ".manuspre.computer",
      ".manus.computer",
      ".manus-asia.computer",
      ".manuscomputer.ai",
      ".manusvm.computer",
      "localhost",
      "127.0.0.1",
    ],
    fs: {
      strict: true,
      deny: ["**/.*"],
    },
  },
});
