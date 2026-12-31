import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import PropTypes from 'prop-types';
import { MdAdd } from 'react-icons/md';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { reqs } from '../../../axios/requests';
import { wordsFor } from '../../../axios/words';
import Loader from '../../utils/Loader';
import Question from '../Blog/Question';
import LoadFailed from '../LoadFailed';
import EntryRow from './EntryRow';
import { useHold } from '../../../hooks/useLeaveGuard';
import { edited, hasEdits, settled } from '../../../utils/edits';
import { typedLink } from '../../../utils/typed';

/**
 * Editor for the About page's employment, education and achievement lists.
 *
 * These were hardcoded arrays in `client/src/Constants/index.js`, so adding a
 * job meant editing source and redeploying the front end. They are rows now.
 *
 * All three sections share one shape because all three render the same four
 * fields; only the labels differ, which is what `SECTIONS` below captures.
 */
const SECTIONS = [
  {
    key: 'experience',
    heading: 'Experience',
    titleLabel: 'Company',
    subtitleLabel: 'Role',
    periodExample: 'Jul 2025 — Jun 2026',
    hasLink: true,
  },
  {
    key: 'achievement',
    heading: 'Achievements',
    titleLabel: 'Award',
    subtitleLabel: 'Awarded by',
    periodExample: '2024',
    hasLink: true,
  },
  {
    key: 'education',
    heading: 'Education',
    titleLabel: 'Degree',
    subtitleLabel: 'Institution',
    periodExample: '2023 — 2027',
    hasLink: false,
  },
];

const PersonalInfo = ({ setPopup, hold, searchTerm = '' }) => {
  const [grouped, setGrouped] = useState(null);
  const [failed, setFailed] = useState('');
  // Entries that are not on the server yet, one per section at most.
  const [fresh, setFresh] = useState({});
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);
  const [justAdded, setJustAdded] = useState(null);
  const [dragging, setDragging] = useState(null);
  // Typed and not saved yet, by entry id.
  const [edits, setEdits] = useState({});
  const isUnsaved = (entry) => hasEdits(edits[entry.id] || {}, entry);
  useHold(hold, 'personal', [...Object.values(grouped || {}).flat(), ...Object.values(fresh)].some(isUnsaved));

  const edit = (entry, next) =>
    setEdits((all) => ({ ...all, [entry.id]: edited(all[entry.id], entry, next) }));

  const report = (text, type) => setPopup({ text, type, state: true });

  const sensors = useSensors(
    useSensor(PointerSensor, {
      // A few pixels of travel before a drag begins, so a click on the handle
      // still reads as a click.
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const load = useCallback(
    () =>
      axios.get(reqs.GET_ABOUT).then(
        ({ data }) => {
          setGrouped(data.result);
          setFailed('');
        },
        (error) => setFailed(wordsFor(error))
      ),
    []
  );

  useEffect(() => {
    load();
  }, [load]);

  // Only here until it is saved: visitors must not read an empty entry.
  const add = (section) => {
    const id = `new-${section}`;
    setFresh((all) => ({ ...all, [section]: all[section] ?? { id, section, title: '', subtitle: '', period: '', link: '' } }));
    setJustAdded(id);
  };

  const drop = ({ id }) => {
    setFresh((all) => Object.fromEntries(Object.entries(all).filter(([, entry]) => entry.id !== id)));
    setEdits((all) => ({ ...all, [id]: {} }));
  };

  const save = async (draft) => {
    // An untouched link is sent back as it is.
    const link = 'link' in (edits[draft.id] || {}) ? typedLink(draft.link) : draft.link;
    if (link === null && draft.link) {
      return report('The link is not a web address. It has to start with https://', 'error');
    }

    if (!draft.title?.trim()) return report('The first field must not be empty.', 'error');

    const isFresh = fresh[draft.section]?.id === draft.id;
    const sent = { title: draft.title, subtitle: draft.subtitle, period: draft.period, link };
    setBusy(true);
    try {
      if (isFresh) {
        const { data } = await axios.post(reqs.ABOUT_ENTRIES, { section: draft.section, ...sent });
        const { id } = data.result;
        setGrouped((all) => ({ ...all, [draft.section]: [data.result, ...all[draft.section].filter((entry) => entry.id !== id)] }));
        // Typed while it was on its way.
        setEdits((all) => ({ ...all, [id]: settled(all[draft.id] || {}, draft) }));
        drop(draft);
      } else {
        const { data } = await axios.patch(`${reqs.ABOUT_ENTRIES}/${draft.id}`, sent);
        setGrouped((all) => ({
          ...all,
          [draft.section]: all[draft.section].map((entry) => (entry.id === draft.id ? data.result : entry)),
        }));
        setEdits((all) => ({ ...all, [draft.id]: settled(all[draft.id] || {}, draft) }));
      }
      await load();
      setJustAdded(null);
      report('Saved', 'success');
    } catch (error) {
      report(wordsFor(error), 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    try {
      await axios.delete(`${reqs.ABOUT_ENTRIES}/${removing.id}`);
    } catch (error) {
      throw new Error(wordsFor(error), { cause: error });
    }
    drop(removing);
    setRemoving(null);
    await load();
  };

  const handleDragEnd = async (sectionKey, event) => {
    setDragging(null);
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const list = grouped[sectionKey] || [];
    const from = list.findIndex((e) => e.id === active.id);
    const to = list.findIndex((e) => e.id === over.id);
    if (from < 0 || to < 0) return;

    const reordered = arrayMove(list, from, to);
    // Optimistic, so the row stays where it was dropped rather than snapping
    // back while the request is in flight. The `load()` afterwards is what
    // makes it truthful: a rejected reorder reverts.
    setGrouped((g) => ({ ...g, [sectionKey]: reordered }));

    setBusy(true);
    try {
      await axios.patch(
        reqs.REORDER_ABOUT,
        { section: sectionKey, order: reordered.map((e) => e.id) }
      );
      await load();
    } catch (error) {
      await load();
      report(wordsFor(error), 'error');
    } finally {
      setBusy(false);
    }
  };

  const matches = (entry) => {
    if (isUnsaved(entry) || entry.id === fresh[entry.section]?.id) return true;
    if (!searchTerm || !searchTerm.trim()) return true;
    const needle = searchTerm.trim().toLowerCase();
    return [entry.title, entry.subtitle, entry.period]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(needle));
  };

  if (!grouped) {
    return (
      <div className='col-span-9'>
        {failed ? <LoadFailed message={failed} onRetry={load} /> : <Loader classes='min-h-60' />}
      </div>
    );
  }

  return (
    <div className='col-span-9 w-full grid gap-5'>
      {SECTIONS.map((section) => {
        const stored = grouped[section.key];
        const all = fresh[section.key] ? [fresh[section.key], ...stored] : stored;
        const visible = all.filter(matches);
        const isFiltered = visible.length !== all.length;

        return (
          <div
            key={section.key}
            className='box-big-shadow bg-primary-dark rounded-xl p-4 sm:p-6 grid gap-5'
          >
            <div className='flex items-center justify-between gap-3 border-b border-secondary-main/30 pb-4'>
              <div className='flex items-baseline gap-3'>
                <h1 className='text-md'>{section.heading}</h1>
                <span className='text-secondary-light text-xs text-montreal-mono'>
                  {all.length} {all.length === 1 ? 'entry' : 'entries'}
                  {isFiltered && ` · ${visible.length} matching`}
                </span>
              </div>
              <button
                type='button'
                disabled={busy || Boolean(fresh[section.key])}
                onClick={() => add(section.key)}
                className='flex items-center gap-1.5 text-sm px-3 py-2 rounded-md border border-onPrimary-main transition-all duration-300 hover:bg-onPrimary-main hover:text-body-main disabled:opacity-50'
              >
                <MdAdd /> Add
              </button>
            </div>

            {visible.length === 0 ? (
              <p className='text-secondary-light text-sm'>
                {all.length === 0 ? 'Nothing here yet.' : 'Nothing matches the search.'}
              </p>
            ) : (
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragStart={(e) => setDragging(e.active.id)}
                onDragCancel={() => setDragging(null)}
                onDragEnd={(e) => handleDragEnd(section.key, e)}
              >
                <SortableContext
                  items={visible.map((e) => e.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className='grid gap-2.5'>
                    {visible.map((entry) => (
                      <EntryRow
                        key={entry.id}
                        entry={entry}
                        edits={edits[entry.id]}
                        onEdit={edit}
                        section={section}
                        position={all.indexOf(entry) + 1}
                        isNew={entry.id === justAdded}
                        busy={busy}
                        onSave={save}
                        onDelete={(entry) => (entry.id === fresh[section.key]?.id ? drop(entry) : setRemoving(entry))}
                      />
                    ))}
                  </div>
                </SortableContext>

                {/*
                  The dragged row is rendered above the list so it follows the
                  cursor cleanly, instead of being clipped by the card it came
                  from.
                */}
                <DragOverlay dropAnimation={null}>
                  {dragging ? (
                    <EntryRow
                      entry={all.find((e) => e.id === dragging) || {}}
                      edits={edits[dragging]}
                      section={section}
                      position={all.findIndex((e) => e.id === dragging) + 1}
                      busy
                      isDragging
                      onSave={() => {}}
                      onDelete={() => {}}
                    />
                  ) : null}
                </DragOverlay>
              </DndContext>
            )}

            {isFiltered && (
              <p className='text-secondary-light text-xs'>
                Clear the search to change the order.
              </p>
            )}
          </div>
        );
      })}

      {removing && (
        <Question title='Delete this entry?' yes='Delete' danger onYes={remove} onClose={() => setRemoving(null)}>
          <p className='wrap-anywhere'>“{removing.title}” disappears from the About page. There is no way back.</p>
        </Question>
      )}
    </div>
  );
};

PersonalInfo.propTypes = {
  setPopup: PropTypes.func.isRequired,
  hold: PropTypes.func.isRequired,
  searchTerm: PropTypes.string,
};

export default PersonalInfo;
