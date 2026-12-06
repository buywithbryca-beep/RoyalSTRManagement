import { useEffect } from "react";

type RouteMetadata = {
  title: string;
  description: string;
  url: string;
  ogTitle: string;
  ogDescription: string;
  image: string;
  twitterTitle: string;
  twitterDescription: string;
};

type ManagedTag = { selector: string; tag: "meta" | "link"; attr: string; attrValue: string; value: string; valueAttr: "content" | "href" };

function upsertTag(definition: ManagedTag) {
  let element = document.querySelector<HTMLElement>(definition.selector);
  const created = !element;
  if (!element) {
    element = document.createElement(definition.tag);
    element.setAttribute(definition.attr, definition.attrValue);
    document.head.appendChild(element);
  }
  const previousValue = element.getAttribute(definition.valueAttr);
  element.setAttribute(definition.valueAttr, definition.value);
  return { element, created, previousValue, valueAttr: definition.valueAttr };
}

/** Updates sharing tags for client navigation; Express serves the same tags to crawlers. */
export function useRouteMetadata(metadata: RouteMetadata) {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = metadata.title;

    const tags: ManagedTag[] = [
      { selector: 'meta[name="description"]', tag: "meta", attr: "name", attrValue: "description", value: metadata.description, valueAttr: "content" },
      { selector: 'link[rel="canonical"]', tag: "link", attr: "rel", attrValue: "canonical", value: metadata.url, valueAttr: "href" },
      { selector: 'meta[property="og:type"]', tag: "meta", attr: "property", attrValue: "og:type", value: "website", valueAttr: "content" },
      { selector: 'meta[property="og:site_name"]', tag: "meta", attr: "property", attrValue: "og:site_name", value: "RoyalSTR", valueAttr: "content" },
      { selector: 'meta[property="og:title"]', tag: "meta", attr: "property", attrValue: "og:title", value: metadata.ogTitle, valueAttr: "content" },
      { selector: 'meta[property="og:description"]', tag: "meta", attr: "property", attrValue: "og:description", value: metadata.ogDescription, valueAttr: "content" },
      { selector: 'meta[property="og:url"]', tag: "meta", attr: "property", attrValue: "og:url", value: metadata.url, valueAttr: "content" },
      { selector: 'meta[property="og:image"]', tag: "meta", attr: "property", attrValue: "og:image", value: metadata.image, valueAttr: "content" },
      { selector: 'meta[name="twitter:card"]', tag: "meta", attr: "name", attrValue: "twitter:card", value: "summary_large_image", valueAttr: "content" },
      { selector: 'meta[name="twitter:title"]', tag: "meta", attr: "name", attrValue: "twitter:title", value: metadata.twitterTitle, valueAttr: "content" },
      { selector: 'meta[name="twitter:description"]', tag: "meta", attr: "name", attrValue: "twitter:description", value: metadata.twitterDescription, valueAttr: "content" },
      { selector: 'meta[name="twitter:image"]', tag: "meta", attr: "name", attrValue: "twitter:image", value: metadata.image, valueAttr: "content" },
    ];
    const snapshots = tags.map(upsertTag);

    return () => {
      document.title = previousTitle;
      snapshots.forEach(({ element, created, previousValue, valueAttr }) => {
        if (created) element.remove();
        else if (previousValue === null) element.removeAttribute(valueAttr);
        else element.setAttribute(valueAttr, previousValue);
      });
    };
  }, [metadata]);
}
