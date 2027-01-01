import { useCallback, useEffect, useState } from 'react';
import {
  createProject,
  editProject,
  listCategories,
  orderProjectMedia,
  readProject,
  removeProjectMedia,
  uploadProjectMedia,
} from '../../../../axios/projects';
import { reqFileWrapper } from '../../../../axios/requests';
import Popup from '../../../utils/Popup';
import Loader from '../../../utils/Loader';
import LoadFailed from '../../LoadFailed';
import ShareCard from '../../ShareCard';
import DeleteProject from '../DeleteProject';
import ProgressAndDel from './ProgressAndDel';
import ProjectTitles from './ProjectTitles';
import { editProjIllustration, newProjIllustration } from '../../../../assets';
import LinksAndTechs from '../ProjectContents/LinksAndTechs';
import Banner from '../ProjectContents/Banner';
import MediaList from '../ProjectContents/MediaList';
import { useLocation, useNavigate } from 'react-router-dom';
import useEdits from '../../../../hooks/useEdits';
import { useHold, useLeaveGuard } from '../../../../hooks/useLeaveGuard';
import { createOrders, inOrder, uploadEach } from '../../../../utils/lists';
import PropTypes from 'prop-types';

const EMPTY = {
  id: null,
  title: '',
  subtitle: '',
  overview: '',
  role: [],
  category: '',
  date: '',
  locationYear: '',
  techStack: [],
  siteLink: '',
  designLink: '',
  codeLink: '',
  links: [],
};
const PARTS = ['text', 'busy', 'videos', 'thumbnailContents', 'sliderContents'];

const ProjectDetails = ({ mode = 'create', projectId }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [formMode, setFormMode] = useState(location.state?.formMode || 'info'); //info||content
  const [projectData, setProjectData] = useState(mode === 'create' ? EMPTY : null);
  const [failed, setFailed] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [popUp, setPopup] = useState({ text: '', type: 'normal', state: false });
  const [categories, setCategories] = useState([]);
  // Both forms stay on the page once they were open: a step to the other one
  // must not take typed text away.
  const [opened, setOpened] = useState([formMode]);
  if (!opened.includes(formMode)) setOpened([...opened, formMode]);

  const { value: shown, unsaved, edit, settle } = useEdits(projectData);
  const hold = useLeaveGuard();
  useHold(hold, 'text', unsaved);
  useHold(hold, 'busy', busy);
  const [sendOrder] = useState(() => createOrders((list, order) => orderProjectMedia(projectId, list, order)));

  const load = useCallback(
    () =>
      readProject(projectId).then(
        (project) => {
          setProjectData(project);
          setFailed('');
        },
        (error) => setFailed(error.message)
      ),
    [projectId]
  );
  useEffect(() => {
    // Only suggestions, so they may fail.
    listCategories().then(setCategories, () => {});
    if (mode === 'edit') load();
  }, [mode, load]);

  if (!projectData) {
    return failed ? <LoadFailed message={failed} onRetry={load} /> : <Loader classes='min-h-60' />;
  }

  const { id } = projectData;
  const say = (text, type) => setPopup({ text, type, state: true });
  const leave = (to, options) => {
    PARTS.forEach((part) => hold(part, false));
    navigate(to, options);
  };

  /** Does it once at a time, and says how it went. Resolves to the answer, or to null. */
  const run = async (doing, work) => {
    if (busy) return null;
    setBusy(true);
    say(doing, 'normal');
    try {
      const answer = await work();
      say(answer.msg, 'success');
      return answer;
    } catch (error) {
      say(error.message, 'error');
      return null;
    } finally {
      setBusy(false);
    }
  };

  const hasTitles = ({ title, subtitle }) => {
    if (title?.trim() && subtitle?.trim()) return true;
    say('A project needs a title and a subtitle.', 'error');
    return false;
  };

  const create = async (data) => {
    if (!hasTitles(data)) return;
    const answer = await run('Creating...', () => createProject(data));
    if (!answer) return;
    const { id: newId, value } = answer.initialInfos;
    leave(`/admin/edit-project/${encodeURIComponent(value)}?id=${newId}`, {
      replace: true,
      state: { formMode: 'content' },
    });
  };

  const save = async (data) => {
    if ('title' in data && !hasTitles(data)) return;
    const answer = await run('Saving...', () => editProject(id, data));
    if (!answer) return;
    setProjectData((project) => ({ ...project, ...answer.result }));
    settle(data);
  };

  const media = {
    /** Resolves to the files that did not get through. */
    onAdd: async (list, files) => {
      let left = files;
      await run('Uploading...', async () => {
        const done = await uploadEach(files, async (file, at) => {
          if (files.length > 1) say(`Uploading ${at + 1} of ${files.length}`, 'normal');
          const { result } = await uploadProjectMedia(id, list, file);
          setProjectData((project) => ({ ...project, [list]: result[list] }));
        });
        left = done.left;
        if (done.wrong) throw done.wrong;
        return { msg: files.length > 1 ? `Added ${files.length} files.` : 'Added.' };
      });
      return left;
    },
    onRefused: (refused) =>
      say(`Not usable here: ${refused.map(({ file }) => file.name).join(', ')}.${refused.length > 1 && refused[0].errors[0]?.code === 'too-many-files' ? ' Choose one.' : ''}`, 'error'),
    onOrder: async (list, order) => {
      const before = projectData[list].map((item) => item.id);
      const arrange = (ids) => setProjectData((project) => ({ ...project, [list]: inOrder(project[list], ids) }));
      arrange(order);
      try {
        await sendOrder(list, order, before);
      } catch (error) {
        arrange(error.saved);
        say(`The new order was not saved. ${error.message}`, 'error');
      }
    },
    onRemove: async (list, itemId) => {
      await removeProjectMedia(id, list, itemId);
      setProjectData((project) => ({
        ...project,
        [list]: list === 'bannerImg' ? null : project[list].filter((item) => item.id !== itemId),
      }));
    },
  };

  const cover = projectData?.thumbnailContents?.[0]?.url || projectData?.bannerImg;

  return (
    <div className='w-full h-full grid gap-6 pb-20'>
      <ProgressAndDel
        formMode={formMode}
        setFormMode={setFormMode}
        project={mode === 'edit' ? projectData : null}
        onDelete={() => setDeleting(true)}
        onHidden={(hidden) => setProjectData((project) => ({ ...project, hidden }))}
        onWrong={(message) => say(message, 'error')}
      />
      {opened.includes('info') && (
        <div className={`w-full h-full grid-cols-10 gap-6 ${formMode === 'info' ? 'grid' : 'hidden'}`}>
          <ProjectTitles
            handleCreateProject={create}
            mode={mode}
            busy={busy}
            categories={categories}
            setFormMode={setFormMode}
            values={shown}
            onEdit={edit}
            unsaved={unsaved}
            handleUpdateProjectInfos={save}
          />
          <div className='w-full grid gap-10 content-start col-span-10 lg:col-span-3'>
            <figure className='box-big-shadow bg-primary-dark rounded-xl p-6'>
              <ShareCard kind='project' title={shown.title || 'Your project'} line={shown.subtitle || ''} cover={cover ? reqFileWrapper(cover) : ''} />
              <figcaption className='mt-4 text-sm text-secondary-light'>
                What people see when this project is shared. It is drawn by itself from the title, the subtitle and the first thumbnail.
              </figcaption>
            </figure>
            <img className='w-full h-auto max-lg:hidden' src={mode === 'create' ? newProjIllustration : editProjIllustration} alt='' />
          </div>
        </div>
      )}
      {mode === 'edit' && opened.includes('content') && (
        <div className={`w-full h-full grid-cols-10 gap-6 ${formMode === 'content' ? 'grid' : 'hidden'}`}>
          <LinksAndTechs
            saved={projectData}
            values={shown}
            onEdit={edit}
            busy={busy}
            unsaved={unsaved}
            handleSubmitData={save}
          />
          <Banner url={projectData.bannerImg} {...media} />
          <MediaList
            list='videos'
            title='Videos'
            hint='mp4, mov, webm or mkv, up to 50 MB each.'
            video
            items={projectData.videos}
            hold={hold}
            classes='col-span-10 xl:col-span-5'
            {...media}
          />
          <MediaList
            list='thumbnailContents'
            title='Thumbnails'
            hint='The first one stands for the project in lists.'
            items={projectData.thumbnailContents}
            hold={hold}
            classes='col-span-10 xl:col-span-5'
            {...media}
          />
          <MediaList
            list='sliderContents'
            title='Pictures'
            hint='The pictures on the page of the project.'
            items={projectData.sliderContents}
            hold={hold}
            classes='col-span-10'
            {...media}
          />
        </div>
      )}

      {deleting && (
        <DeleteProject
          id={id}
          title={projectData.title}
          onClose={() => setDeleting(false)}
          onDone={() => leave('/admin/projects', { replace: true })}
        />
      )}
      <Popup setPopup={setPopup} state={popUp.state} loading={busy} text={popUp.text} type={popUp.type} />
    </div>
  );
};

ProjectDetails.propTypes = {
  mode: PropTypes.string,
  projectId: PropTypes.string,
};

export default ProjectDetails;
