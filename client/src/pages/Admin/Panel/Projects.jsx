import { useCallback, useEffect, useState } from 'react';
import { useOutletContext, Link } from 'react-router-dom';
import { MdAddCircleOutline } from 'react-icons/md';
import DeleteProject from '../../../components/Admin/Projects/DeleteProject';
import ProjectCard from '../../../components/Admin/Projects/ProjectCard';
import LoadFailed from '../../../components/Admin/LoadFailed';
import Loader from '../../../components/utils/Loader';
import { listProjects, reorderProjects } from '../../../axios/projects.js';
import Popup from '../../../components/utils/Popup.jsx';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragOverlay,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
} from '@dnd-kit/sortable';

const holds = ({ title, subtitle, value }, needle) =>
  [title, subtitle, value].some((text) => text?.toLowerCase().includes(needle));

const Projects = () => {
  const { setPageTitle, searchTerm } = useOutletContext();
  const [projects, setProjects] = useState(null);
  const [failed, setFailed] = useState('');
  const [activeId, setActiveId] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [popUp, setPopup] = useState({ text: '', type: 'normal', state: false });

  const load = useCallback(
    () =>
      listProjects().then(
        (list) => {
          setProjects(list);
          setFailed('');
        },
        (error) => setFailed(error.message)
      ),
    []
  );
  useEffect(() => {
    setPageTitle('All Projects');
    load();
  }, [setPageTitle, load]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  const warn = (text) => setPopup({ text, type: 'error', state: true });

  if (failed && !projects) return <LoadFailed message={failed} onRetry={load} />;
  if (!projects) return <Loader classes='min-h-60' />;

  // In a part of the list a new place would say nothing about the rest.
  const needle = searchTerm?.trim().toLowerCase();
  const visible = needle ? projects.filter((project) => holds(project, needle)) : projects;
  const active = projects.find((project) => project.id === activeId);

  const change = (id, fields) =>
    setProjects((list) => list.map((one) => (one.id === id ? { ...one, ...fields } : one)));

  const drop = async ({ active: moved, over }) => {
    setActiveId(null);
    if (!over || moved.id === over.id) return;
    const at = (id) => projects.findIndex((project) => project.id === id);
    const next = arrayMove(projects, at(moved.id), at(over.id));
    setProjects(next);
    try {
      await reorderProjects(next.map(({ id }, displayOrder) => ({ id, displayOrder })));
    } catch (error) {
      warn(`The new order was not saved. ${error.message}`);
      setProjects(projects);
    }
  };

  const card = { onDelete: setDeleting, onHidden: (id, hidden) => change(id, { hidden }), onWrong: warn };

  return (
    <div className='flex flex-col gap-5 pb-20'>
      {needle && (
        <p className='mb-4 text-sm wrap-anywhere text-secondary-light'>
          {visible.length === 0
            ? `Nothing matches "${searchTerm}".`
            : `${visible.length} of ${projects.length} projects match "${searchTerm}".`}
        </p>
      )}

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={(event) => setActiveId(event.active.id)}
        onDragCancel={() => setActiveId(null)}
        onDragEnd={drop}
      >
        <SortableContext items={visible.map(({ id }) => id)} strategy={rectSortingStrategy}>
          <div className='flex flex-row flex-wrap gap-5'>
            {!needle && projects.length === 0 && (
              <Link
                to='/admin/add-project'
                className='grid min-h-75 w-70 place-items-center gap-2 rounded-xl border border-dashed border-secondary-main/50 text-secondary-light transition-all duration-300 hover:border-onPrimary-main hover:text-primary-main'
              >
                <div className='grid place-items-center gap-2'>
                  <MdAddCircleOutline className='text-3xl' />
                  <span className='text-sm'>Add a project</span>
                </div>
              </Link>
            )}
            {visible.map((project) => (
              <ProjectCard key={project.id} project={project} fixed={Boolean(needle)} {...card} />
            ))}
          </div>
        </SortableContext>

        <DragOverlay dropAnimation={null}>
          {active && (
            <div className='opacity-90 shadow-2xl'>
              <ProjectCard project={active} {...card} />
            </div>
          )}
        </DragOverlay>
      </DndContext>

      {deleting && (
        <DeleteProject
          id={deleting.id}
          title={deleting.title}
          onClose={() => setDeleting(null)}
          onDone={() => {
            setProjects((list) => list.filter(({ id }) => id !== deleting.id));
            setDeleting(null);
          }}
        />
      )}
      <Popup setPopup={setPopup} state={popUp.state} text={popUp.text} type={popUp.type} />
    </div>
  );
};

export default Projects;
