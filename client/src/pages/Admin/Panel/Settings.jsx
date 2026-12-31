import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';
import { reqs } from '../../../axios/requests';
import { wordsFor } from '../../../axios/words';
import LoadFailed from '../../../components/Admin/LoadFailed';
import Loader from '../../../components/utils/Loader';
import Technologies from '../../../components/Admin/Settings/Technologies';
import ResumeManager from '../../../components/Admin/Settings/ResumeManager';
import AccountManager from '../../../components/Admin/Settings/AccountManager';
import PersonalInfo from '../../../components/Admin/Settings/PersonalInfo';
import Popup from '../../../components/utils/Popup';
import { useLeaveGuard } from '../../../hooks/useLeaveGuard';
import { useLocation, useNavigate, useOutletContext } from 'react-router-dom';

/**
 * The open tab is the hash of the address, so a reload, a bookmark or a link
 * from an alert leads to it.
 */
const TABS = [
  { key: 'technologies', label: 'Technologies' },
  { key: 'personal', label: 'Personal info' },
  { key: 'resume', label: 'Resume' },
  { key: 'accounts', label: 'Accounts' },
];

const WITH_SETTINGS = ['technologies', 'resume'];

const Settings = () => {
  const { setPageTitle, searchTerm } = useOutletContext();
  // undefined until it is read, null when the site has none yet.
  const [settings, setSettings] = useState(undefined);
  const [failed, setFailed] = useState('');
  const [popUp, setPopup] = useState({ text: '', type: 'normal', state: false });

  const load = useCallback(
    () =>
      axios.get(reqs.GET_SETTINGS).then(
        ({ data }) => {
          setSettings(data.result ?? null);
          setFailed('');
        },
        (error) => setFailed(wordsFor(error))
      ),
    []
  );
  useEffect(() => {
    setPageTitle('Settings');
    load();
  }, [setPageTitle, load]);

  /** Resolves to whether it was stored. */
  const saveTechnologies = async (technologies) => {
    try {
      if (settings) {
        await axios.patch(`${reqs.EDIT_SETTINGS}/${settings.id}`, { technologies });
        setSettings((was) => ({ ...was, technologies }));
      } else {
        const { data } = await axios.post(reqs.ADD_SETTINGS, { technologies });
        setSettings(data.settings);
      }
      setPopup({ text: 'Saved', type: 'success', state: true });
      return true;
    } catch (error) {
      setPopup({ text: wordsFor(error), type: 'error', state: true });
      return false;
    }
  };

  const { hash } = useLocation();
  const navigate = useNavigate();
  const tab = TABS.find(({ key }) => hash === `#${key}`)?.key ?? 'technologies';
  // A tab that was open stays on the page, so its unsaved work survives.
  const [opened, setOpened] = useState([tab]);
  if (!opened.includes(tab)) setOpened([...opened, tab]);
  const hold = useLeaveGuard();

  return (
    <div className='h-full w-full grid gap-5'>
      <div className='flex items-center gap-1 overflow-x-auto [scrollbar-width:none] border-b border-secondary-main/40'>
        {TABS.map((item) => (
          <button
            key={item.key}
            type='button'
            // Replaced, so Back leaves the page and does not walk through the tabs.
            onClick={() => navigate(`#${item.key}`, { replace: true })}
            aria-current={tab === item.key ? 'page' : undefined}
            className={`shrink-0 whitespace-nowrap px-4 py-2.5 text-sm transition-all duration-300 border-b-2 ${
              tab === item.key
                ? 'border-onPrimary-main text-primary-main'
                : 'border-transparent text-secondary-light hover:text-primary-main'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {opened.map((key) => (
        <div key={key} className={`grid-cols-9 gap-5 ${tab === key ? 'grid' : 'hidden'}`}>
          {WITH_SETTINGS.includes(key) && settings === undefined && (
            <div className='col-span-9'>
              {failed ? <LoadFailed message={failed} onRetry={load} /> : <Loader classes='min-h-60' />}
            </div>
          )}
          {key === 'technologies' && settings !== undefined && (
            <Technologies technologies={settings?.technologies} hold={hold} onSave={saveTechnologies} />
          )}

          {/*
            The resume is a part of the settings row. Without one the server
            refuses the upload, so this says it before.
          */}
          {key === 'resume' &&
            settings !== undefined &&
            (settings ? (
              <ResumeManager
                settings={settings}
                setPopup={setPopup}
                onChange={(patch) =>
                  setSettings((current) => ({ ...current, ...patch }))
                }
              />
            ) : (
              <div className='col-span-9 box-big-shadow bg-primary-dark rounded-xl p-8'>
                <p className='text-secondary-light text-sm'>
                  Save the technologies first, then upload the resume.
                </p>
              </div>
            ))}

          {/* Employment, education and achievements shown on the About page. */}
          {key === 'personal' && (
            <PersonalInfo setPopup={setPopup} searchTerm={searchTerm} hold={hold} />
          )}

          {/* Account management does not depend on the settings row existing. */}
          {key === 'accounts' && <AccountManager setPopup={setPopup} />}
        </div>
      ))}
      <Popup setPopup={setPopup} state={popUp.state} text={popUp.text} type={popUp.type} />
    </div>
  );
};

export default Settings;
