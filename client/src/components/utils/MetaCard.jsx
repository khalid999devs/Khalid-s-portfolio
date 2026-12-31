import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { isUpwork } from '../../config';
import { wordsOf } from '../../Constants/search';
import {
  DEFAULT_DESCRIPTION,
  publicRoutes,
  summarise,
  withSiteName,
} from '../../Constants/routes';

const SITE = isUpwork ? window.location.origin : 'https://khalidahammed.com';

const SHARE_ALT = 'Khalid Ahammed, software engineer';

// '/About-Me/' and '/about-me' are one page, and so are '%40' and '@'.
const pageKey = (pathname) => {
  const path = pathname.replace(/\/+$/, '') || '/';
  try {
    return decodeURIComponent(path).toLowerCase();
  } catch {
    return path.toLowerCase();
  }
};

const setTag = (tag, [name, value], attribute, content) => {
  let element = document.head.querySelector(`${tag}[${name}="${value}"]`);
  if (!element) {
    element = document.createElement(tag);
    element.setAttribute(name, value);
    document.head.append(element);
  }
  element.setAttribute(attribute, content);
};

/**
 * Sets the page's title, description, link preview and canonical address.
 *
 * It updates the tags the HTML arrived with. React 19 can hoist <title> and
 * <meta> from a component, but it adds them beside the ones already there, so
 * every page had two descriptions and two og:titles.
 *
 * A page from scripts/prerender.mjs arrives with its own tags and is left
 * alone until the visitor moves to another page.
 *
 * Pages in Constants/routes.js take their title and description from there. For
 * a project, Constants/search.js comes before the props.
 */
function MetaCard({ title, description, image, path }) {
  // Kept from mount: an outgoing page renders again after the address changed.
  const [pathname] = useState(() => window.location.pathname);

  useEffect(() => {
    const root = document.documentElement;
    const key = pageKey(pathname);
    if (root.dataset.page) {
      if (pageKey(root.dataset.page) === key) return;
      delete root.dataset.page;
      document.head
        .querySelectorAll('[data-page-only]')
        .forEach((element) => element.remove());
    }

    const route = publicRoutes.find((item) => item.path === key);
    const words = route
      ? { ...route, ...(isUpwork && route.upwork) }
      : key.startsWith('/singleproject/')
        ? wordsOf(key)
        : {};
    const pageTitle = route ? words.title : withSiteName(words.title || title);
    const summary =
      words.description || summarise(description) || DEFAULT_DESCRIPTION;
    const picture = image || `${SITE}/og-banner.jpg`;
    const url = SITE + (route?.path || path || pathname.replace(/\/+$/, ''));

    document.title = pageTitle;
    setTag('meta', ['name', 'description'], 'content', summary);
    setTag('meta', ['property', 'og:title'], 'content', pageTitle);
    setTag('meta', ['property', 'og:description'], 'content', summary);
    setTag('meta', ['property', 'og:image'], 'content', picture);
    setTag('meta', ['property', 'og:image:alt'], 'content', image ? title : SHARE_ALT);
    setTag('meta', ['property', 'og:url'], 'content', url);
    setTag('meta', ['name', 'twitter:title'], 'content', pageTitle);
    setTag('meta', ['name', 'twitter:description'], 'content', summary);
    setTag('meta', ['name', 'twitter:image'], 'content', picture);
    if (!isUpwork) setTag('link', ['rel', 'canonical'], 'href', url);
  }, [title, description, image, path, pathname]);

  return null;
}

MetaCard.propTypes = {
  title: PropTypes.string,
  description: PropTypes.string,
  image: PropTypes.string,
  path: PropTypes.string,
};

export default MetaCard;
