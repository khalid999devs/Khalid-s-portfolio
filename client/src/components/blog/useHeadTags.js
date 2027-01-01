import { useEffect, useState } from 'react';
import { serverOrigin } from '../../axios/requests';
import { isUpwork } from '../../config';
import { FEED, FEED_TITLE, graphJson } from './structured';

const add = (tag, attributes, text) => {
  const element = document.createElement(tag);
  Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value));
  if (text) element.textContent = text;
  document.head.append(element);
  return element;
};

const NONE = [];

/**
 * The tags only the blog has: its feed, its structured data and what a link
 * preview says about an article. A page from the build arrives with them.
 */
export const useHeadTags = ({ graph, tags = NONE, article = false, ready = true }) => {
  // The page that was open when the visit began. MetaCard forgets it afterwards.
  const [given] = useState(() => {
    if (typeof document === 'undefined') return true;
    const page = document.documentElement.dataset.page;
    return Boolean(page) && page.toLowerCase() === window.location.pathname.replace(/\/+$/, '').toLowerCase();
  });

  useEffect(() => {
    if (isUpwork || given || !ready) return undefined;
    const added = [
      add('link', { rel: 'alternate', type: 'application/rss+xml', title: FEED_TITLE, href: serverOrigin + FEED }),
      add('script', { type: 'application/ld+json' }, graphJson(graph)),
      ...tags.map(([kind, name, content]) => add('meta', { [kind]: name, content })),
    ];
    const type = document.head.querySelector('meta[property="og:type"]');
    if (article) type?.setAttribute('content', 'article');
    return () => {
      added.forEach((element) => element.remove());
      type?.setAttribute('content', 'website');
    };
  }, [given, ready, graph, tags, article]);
};
