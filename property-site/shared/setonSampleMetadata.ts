export const SETON_SAMPLE_ROUTES = [
  "/seton-social",
  "/seton-investment-overview",
];

/** Pure static HTML metadata transformation, shared by Vite and Express. */
export function setonSampleHtml(baseHtml: string, route: string): string {
  const investor = route === "/seton-investment-overview";
  const title = investor
    ? "Seton Investment Overview | The Seton Social"
    : "The Seton Social | A Calgary Stay, Well Considered";
  const description = investor
    ? "Investor edition for 19826 45 St SE, Calgary, with supplied analyzer reports, comparable listings and illustrative five year scenarios."
    : "Discover The Seton Social, a magazine inspired townhouse concept in Calgary with a connected neighbourhood and a digital welcome guide.";
  let html = baseHtml
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${title}</title>`)
    .replace(
      /<meta\b[^>]*(?:property="og:[^"]+"|name="twitter:[^"]+")[^>]*>/gi,
      ""
    )
    .replace(/<link\b[^>]*rel="canonical"[^>]*>/gi, "")
    .replace(
      /<script\b[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi,
      ""
    )
    .replace(/<meta name="keywords"[^>]*>/i, "")
    .replace(
      /<meta name="description"[^>]*>/i,
      `<meta name="description" content="${description}" />`
    )
    .replace(
      /<meta name="robots"[^>]*>/i,
      '<meta name="robots" content="noindex, nofollow, noarchive" />'
    );
  if (!investor) {
    const url = "https://premiumstays.vip/seton-social";
    const image =
      "https://premiumstays.vip/manus-storage/public/seton-hero_973ca291.webp";
    const tags = `<link rel="canonical" href="${url}" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="The Seton Social" />
<meta property="og:title" content="${title}" />
<meta property="og:description" content="${description}" />
<meta property="og:url" content="${url}" />
<meta property="og:image" content="${image}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${title}" />
<meta name="twitter:description" content="${description}" />
<meta name="twitter:image" content="${image}" />`;
    html = html.replace("</head>", `${tags}\n</head>`);
  }
  return html;
}
