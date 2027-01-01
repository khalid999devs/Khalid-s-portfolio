import { useEffect, useState } from 'react';
import Navbar from './components/Navs/Navbar';
import Connection from './components/utils/Connection';
import { fetchProjects, fetchSettings } from './api/public';
import { knownProjects, knownSettings } from './api/known';
import { newer } from './api/shape';
import MouseMoveEffect from './animations/MouseMoveEffect';
import Space from './components/Space/Space';
import { useVisitTracking } from './hooks/useVisitTracking';
import AnimatedOutlet from './animations/AnimatedOutlet';
import { SmoothScroll } from './animations/SmoothScroll';
import { AppContext } from './hooks/useAppContext';

const App = () => {
  // Anonymous page view counting. Fire and forget, and skipped for /admin.
  useVisitTracking();
  // The build already knows both, so no page waits for the API.
  const [settings, setSettings] = useState(knownSettings);
  const [appData, setAppData] = useState({ projects: knownProjects });

  useEffect(() => {
    const failed = (error) => console.error('Error fetching data:', error);

    // The same answer as before changes nothing, so no page starts over.
    fetchSettings()
      .then((answer) => {
        if (answer?.succeed) setSettings((was) => newer(was, answer.result));
      })
      .catch(failed);
    fetchProjects()
      .then((answer) => {
        if (answer?.succeed) setAppData((was) => newer(was, { projects: answer.result }));
      })
      .catch(failed);
  }, []);

  return (
    <SmoothScroll>
      <AppContext.Provider value={{ settings, setSettings, appData }}>
        {/* Outside, so the logo keeps its place while the galaxy stands before the page. */}
        <Navbar />
        <Connection />
        <div className='isolate flex min-h-svh w-full flex-col bg-body-main'>
          <MouseMoveEffect />
          <Space>
            {/* Each route renders exactly one MetaCard. React 19 does not merge two. */}
            <AnimatedOutlet />
          </Space>
        </div>
      </AppContext.Provider>
    </SmoothScroll>
  );
};

export default App;
