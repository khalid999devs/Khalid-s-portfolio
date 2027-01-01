import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { MdAdd, MdOpenInNew } from 'react-icons/md';
import { listThings, orderThings, saveThing } from '../../../axios/lab';
import AddThing from '../../../components/Admin/Lab/AddThing';
import DeleteThing from '../../../components/Admin/Lab/DeleteThing';
import LabStyles from '../../../components/Admin/Lab/LabStyles';
import ThingRow from '../../../components/Admin/Lab/ThingRow';
import LoadFailed from '../../../components/Admin/LoadFailed';
import Loader from '../../../components/utils/Loader';
import Popup from '../../../components/utils/Popup';
import { createOrders, inOrder, movedTo } from '../../../utils/lists';

const idsOf = (things) => things.map(({ id }) => id);

/** The coding lab: what stands in it and in which order. */
const Lab = () => {
  const { setPageTitle } = useOutletContext();
  const navigate = useNavigate();
  const [things, setThings] = useState(null);
  const [failed, setFailed] = useState('');
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [popup, setPopup] = useState({ text: '', type: 'normal', state: false });
  const [sendOrder] = useState(() => createOrders((_, ids) => orderThings(ids)));
  const say = (text, type = 'success') => setPopup({ text, type, state: true });

  const load = useCallback(
    () =>
      listThings().then(
        (list) => {
          setThings(list);
          setFailed('');
        },
        (error) => setFailed(error.message)
      ),
    []
  );
  useEffect(() => {
    setPageTitle('Coding Lab');
    load();
  }, [setPageTitle, load]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const hide = async ({ id, name, hidden }) => {
    setBusy(true);
    try {
      const saved = await saveThing(id, { hidden: !hidden });
      setThings((all) => all.map((one) => (one.id === id ? saved : one)));
      say(hidden ? `“${name}” is on the site.` : `“${name}” is hidden.`);
    } catch (error) {
      say(error.message, 'error');
    }
    setBusy(false);
  };

  const drop = async ({ active, over }) => {
    if (!over || active.id === over.id) return;
    const ids = idsOf(things);
    const next = movedTo(ids, ids.indexOf(active.id), ids.indexOf(over.id));
    setThings((all) => inOrder(all, next));
    try {
      await sendOrder('lab', next, ids);
    } catch (error) {
      say(`The new order was not saved. ${error.message}`, 'error');
      setThings((all) => inOrder(all, error.saved));
    }
  };

  if (failed && !things) return <LoadFailed message={failed} onRetry={load} />;
  if (!things) return <Loader classes='min-h-60' />;

  return (
    <div className='posts'>
      <LabStyles />
      <div className='posts-head'>
        <p className='max-w-xl text-sm text-secondary-light'>
          What stands on your Coding Lab page, in this order. Drag to change it.
        </p>
        <div className='lab-actions'>
          <a className='btn' href='/coding-lab' target='_blank' rel='noopener'><MdOpenInNew aria-hidden /> Open the page</a>
          <button type='button' className='btn is-main' onClick={() => setAdding(true)}><MdAdd aria-hidden /> Add something</button>
        </div>
      </div>

      {things.length === 0 ? (
        <p className='posts-empty'>The lab is empty.</p>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={drop}>
          <SortableContext items={idsOf(things)} strategy={verticalListSortingStrategy}>
            <ul className='posts-list'>
              {things.map((thing) => (
                <ThingRow key={thing.id} thing={thing} busy={busy} onHide={() => hide(thing)} onDelete={() => setDeleting(thing)} />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}

      {adding && <AddThing onAdded={({ id }) => navigate(`/admin/coding-lab/${id}`)} onClose={() => setAdding(false)} />}
      {deleting && (
        <DeleteThing
          thing={deleting}
          onClose={() => setDeleting(null)}
          onDone={() => {
            setThings((all) => all.filter(({ id }) => id !== deleting.id));
            setDeleting(null);
          }}
        />
      )}
      <Popup setPopup={setPopup} state={popup.state} text={popup.text} type={popup.type} />
    </div>
  );
};

export default Lab;
