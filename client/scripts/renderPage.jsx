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

export { socialLinks } from '../src/Constants';

const nothing = () => {};
const values = {
  settings: knownSettings,
  setSettings: nothing,
  appData: { projects: knownProjects },
};

const app = (path) => (
  <AppContext.Provider value={values}>
    <Navbar />
    <Outlet />
    <Footer pathname={path} />
  </AppContext.Provider>
);

const children = await Promise.all(
  publicRoutes.map(async ({ id, path }) =>
    path === '/'
      ? { index: true, Component: Home }
      : { path: path.slice(1), ...(await lazyPage(id).lazy()) }
  )
);

/** The markup of one address, as the browser would first show it. `post` is what a blog page has in it. */
export const renderPage = (path, post) => {
  const router = createMemoryRouter(
    [{ path: '/', element: app(path), errorElement: <ErrorPage />, children }],
    { initialEntries: [path] }
  );
  // Only while rendering: libraries that look for a browser do so when they load.
  globalThis.window = { location: { pathname: path, hash: '', search: '', origin: '' } };
  globalThis.matchMedia = () => ({ matches: true }); // for less motion, so nothing waits to be drawn
  globalThis.postOfPage = post;
  try {
    return renderToStaticMarkup(<RouterProvider router={router} />);
  } finally {
    delete globalThis.window;
    delete globalThis.matchMedia;
    delete globalThis.postOfPage;
    router.dispose();
  }
};
