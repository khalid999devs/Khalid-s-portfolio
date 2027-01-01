import { Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './index.css';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import ErrorPage from './pages/ErrorPage.jsx';
import Home from './pages/Home.jsx';

//admin
import {
  Login,
  Admin,
  Dashboard,
  AdminProjects,
  EditProject,
  CreateProject,
  Blog,
  WritePost,
  PreviewPost,
  Lab,
  EditThing,
  PreviewThing,
  Messages,
  Settings,
  Messaging,
} from './pages/Admin/lazy.js';

//client
import { lazyPage, warmPages } from './pages/lazy.js';

import Loader from './components/utils/Loader.jsx';
import Started from './components/utils/Started.jsx';
import { publicRoutes } from './Constants/routes.js';
import { installChunkRecovery } from './utils/chunkRecovery.js';
import { installErrorReporting, reportError } from './utils/reportError.js';

installErrorReporting();
installChunkRecovery();

// From the list the sitemap is made of, so no page can be missing from search. A
// route without a page stops here. The router would draw it as a blank page.
const publicChildren = publicRoutes.map(({ id, path }) => {
  if (path === '/') return { index: true, element: <Home /> };

  const page = lazyPage(id);
  if (!page) throw new Error(`No page component for route "${id}"`);
  return { path: path.slice(1), ...page };
});

const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    errorElement: <ErrorPage />,
    children: [
      ...publicChildren,
      // Among the public pages, so they look exactly like one.
      ...[
        ['admin/blog/:id/preview', PreviewPost],
        ['admin/coding-lab/:id/preview', PreviewThing],
      ]
        .filter(([, Page]) => Page)
        .map(([path, Page]) => ({
          path,
          element: (
            <Suspense fallback={<Loader classes='min-h-screen' />}>
              <Page />
            </Suspense>
          ),
        })),
    ],
  },
  {
    path: '/admin-login',
    element: (
      <Suspense fallback={<Loader classes={'z-40 w-screen! h-screen!'} />}>
        <Login />
      </Suspense>
    ),
    errorElement: <ErrorPage />,
  },
  {
    path: '/admin',
    element: (
      <Suspense fallback={<Loader classes={'z-40 w-screen! h-screen!'} />}>
        <Admin />
      </Suspense>
    ),
    errorElement: <ErrorPage />,
    children: [
      {
        index: true,
        element: <Dashboard />,
      },
      {
        path: 'projects',
        element: <AdminProjects />,
      },
      {
        path: 'edit-project/:value',
        element: <EditProject />,
      },
      {
        path: 'add-project',
        element: <CreateProject />,
      },
      ...(Blog
        ? [
            { path: 'blog', element: <Blog /> },
            { path: 'blog/:id', element: <WritePost /> },
          ]
        : []),
      ...(Lab
        ? [
            { path: 'coding-lab', element: <Lab /> },
            { path: 'coding-lab/:id', element: <EditThing /> },
          ]
        : []),
      ...(Messages ? [{ path: 'messages', element: <Messages /> }] : []),
      {
        path: 'messaging',
        element: <Messaging />,
      },
      {
        path: 'settings',
        element: <Settings />,
      },
    ],
  },
  {
    path: '/error',
    element: <ErrorPage />,
  },
]);

// No HelmetProvider: MetaCard renders <title>/<meta> directly and React 19
// hoists them into <head>. See the note in MetaCard.jsx.
const mount = () =>
  createRoot(document.getElementById('root'), {
    // Errors an error boundary caught: logged as before, and reported.
    onCaughtError: (error, info) => {
      console.error(error, info?.componentStack);
      reportError('react', error);
    },
  }).render(
    <Started>
      <RouterProvider router={router} />
    </Started>
  );

// The build loads the stylesheet without blocking the first paint (see
// vite.config.js), so the app waits for it here and never renders unstyled.
const stylesheet = document.querySelector('link[data-app-css]');

// A page that comes with its route: the loader in index.html stays up for it.
const firstPage = new Promise((resolve) => {
  if (router.state.initialized) {
    resolve();
    return;
  }
  const stop = router.subscribe(({ initialized }) => {
    if (!initialized) return;
    stop();
    resolve();
  });
});

// boot.js switches it on as well; done here too so the app never depends on it.
const start = async () => {
  if (stylesheet) stylesheet.media = 'all';
  // WebKit may load it again here. Until then it is known, but not in use.
  const styled = () => getComputedStyle(document.documentElement).getPropertyValue('--spacing');
  for (let i = 0; stylesheet && !styled() && i < 120; i += 1) await new Promise((done) => setTimeout(done, 16));
  await firstPage;
  mount();
  // The admin panel leads to no public page.
  if (!window.location.pathname.startsWith('/admin')) warmPages();
};

if (!stylesheet || stylesheet.sheet || stylesheet.media !== 'print') {
  start();
} else {
  stylesheet.addEventListener('load', start, { once: true });
  stylesheet.addEventListener('error', start, { once: true });
}
