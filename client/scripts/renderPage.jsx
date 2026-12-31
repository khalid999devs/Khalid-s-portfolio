import { renderToStaticMarkup } from 'react-dom/server';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router';
import { knownProjects, knownSettings } from '../src/api/known';
import Footer from '../src/components/Footer/Footer';
import Navbar from '../src/components/Navs/Navbar';
import { publicRoutes } from '../src/Constants/routes';
import { AppContext } from '../src/hooks/useAppContext';
import ErrorPage from '../src/pages/ErrorPage';
import Home from '../src/pages/Home';
import { lazyPage } from '../src/pages/lazy';
import { parse } from './staticHtml.mjs';

export { socialLinks } from '../src/Constants';

const nothing = () => {};
const values = {
  settings: knownSettings,
  setSettings: nothing,
  appData: { projects: knownProjects },
};

const app = (
  <AppContext.Provider value={values}>
    <Navbar />
    <Outlet />
    <Footer />
  </AppContext.Provider>
);

const children = await Promise.all(
  publicRoutes.map(async ({ id, path }) =>
    path === '/'
      ? { index: true, Component: Home }
      : { path: path.slice(1), ...(await lazyPage(id).lazy()) }
  )
);

// The overview of a project may be HTML, which the page reads with a DOMParser.
const asDom = (node) =>
  typeof node === 'string'
    ? { nodeType: 3, data: node.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&nbsp;/g, '\u00a0').replace(/&amp;/g, '&') }
    : {
        nodeType: 1,
        tagName: node.tag.toUpperCase(),
        childNodes: node.children.map(asDom),
        getAttribute: (name) => node.attributes[name] ?? null,
      };

class DOMParser {
  parseFromString(html) {
    return { body: asDom(parse(html)) };
  }
}

/** The markup of one address, as the browser would first show it. `post` is what a blog page has in it. */
export const renderPage = (path, post) => {
  const router = createMemoryRouter(
    [{ path: '/', element: app, errorElement: <ErrorPage />, children }],
    { initialEntries: [path] }
  );
  // Only while rendering: libraries that look for a browser do so when they load.
  globalThis.window = { location: { pathname: path, hash: '', search: '', origin: '' } };
  globalThis.DOMParser = DOMParser;
  globalThis.postOfPage = post;
  try {
    return renderToStaticMarkup(<RouterProvider router={router} />);
  } finally {
    delete globalThis.window;
    delete globalThis.DOMParser;
    delete globalThis.postOfPage;
    router.dispose();
  }
};
