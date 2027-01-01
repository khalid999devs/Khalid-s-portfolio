import { useCallback, useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { MdArrowBack, MdOpenInNew, MdOutlineDelete } from 'react-icons/md';
import { listThings, removeLabPicture, saveThing, uploadLabPicture } from '../../../axios/lab';
import Address from '../../../components/Admin/Blog/Address';
import Cover from '../../../components/Admin/Blog/Cover';
import Preview from '../../../components/Admin/Blog/Preview';
import Question from '../../../components/Admin/Blog/Question';
import { useCover } from '../../../components/Admin/Blog/useCover';
import DeleteThing from '../../../components/Admin/Lab/DeleteThing';
import LabStyles from '../../../components/Admin/Lab/LabStyles';
import { MOST, readyThing, SHOWN } from '../../../components/Admin/Lab/fields';
import { pictureOf } from '../../../components/Admin/Lab/picture';
import LoadFailed from '../../../components/Admin/LoadFailed';
import MoreLinks from '../../../components/Admin/Projects/ProjectContents/MoreLinks';
import RichTextEditor from '../../../components/Admin/RichTextEditor';
import Visibility from '../../../components/Admin/Visibility';
import Loader from '../../../components/utils/Loader';
import Popup from '../../../components/utils/Popup';
import { labDescription, labDoor, labTitle } from '../../../Constants/lab';
import useEdits from '../../../hooks/useEdits';
import { useHold, useLeaveGuard } from '../../../hooks/useLeaveGuard';

const Form = ({ saved, onSaved }) => {
  const navigate = useNavigate();
  const { id, builtin, hidden } = saved;
  const { value, unsaved, edit, settle } = useEdits(saved);
  const [busy, setBusy] = useState(false);
  const [wrongLinks, setWrongLinks] = useState([]);
  const [asked, setAsked] = useState('');
  const [popup, setPopup] = useState({ text: '', type: 'normal', state: false });
  const hold = useLeaveGuard();
  useHold(hold, 'thing', unsaved);
  const upload = useCover((file, onProgress) => uploadLabPicture(id, file, onProgress), onSaved);

  const say = (text, type = 'success') => setPopup({ text, type, state: true });
  const change = (fields) => edit((now) => ({ ...now, ...fields }));
  const typed = (name) => ({ value: value[name] ?? '', maxLength: MOST[name], onChange: (event) => change({ [name]: event.target.value }) });
  const auto = labDescription({ ...value, description: '' });
  const preview = hidden && !builtin;
  const said = { ...value, name: value.name.trim() || 'Without a name' };

  const save = async () => {
    const { fields, wrong, links } = readyThing(value, saved);
    setWrongLinks(links);
    if (wrong) {
      say(wrong, 'error');
      return;
    }
    setBusy(true);
    try {
      onSaved(await saveThing(id, fields));
      // What was typed while it was on its way stays.
      settle(value);
      say('Saved.');
    } catch (error) {
      say(error.message, 'error');
    }
    setBusy(false);
  };

  return (
    <div className='lab-form'>
      <LabStyles />
      <div className='lab-top'>
        <Link to='/admin/coding-lab' className='btn is-quiet'><MdArrowBack aria-hidden /> Coding Lab</Link>
        <div className='lab-actions'>
          <Visibility
            hidden={hidden}
            onFlip={async (next) => {
              if (unsaved) throw new Error('Save your changes first.');
              onSaved(await saveThing(id, { hidden: next }));
            }}
            onWrong={(text) => say(text, 'error')}
          />
          <a className='btn is-small' href={preview ? `/admin/coding-lab/${id}/preview` : labDoor(saved)} target='_blank' rel='noopener'>
            <MdOpenInNew aria-hidden /> {preview ? 'Preview' : 'Open'}
          </a>
          {!builtin && (
            <button type='button' className='btn is-small is-danger' onClick={() => setAsked('delete')}><MdOutlineDelete aria-hidden /> Delete</button>
          )}
        </div>
      </div>

      {builtin && (
        <p className='posts-message'>
          This is a part of your home page. These words and this picture are for the Coding Lab page and for shared links. The home page itself stays as it is, also when you hide this here.
        </p>
      )}

      <div className='lab-columns'>
        <div className='lab-column'>
          <label className='field'>
            <span>Name</span>
            <input type='text' autoComplete='off' required {...typed('name')} />
          </label>
          <label className='field'>
            <span>One line about it <small>{(value.line ?? '').length} of {MOST.line}</small></span>
            <input type='text' autoComplete='off' placeholder='What somebody can do with it' {...typed('line')} />
          </label>
          {!builtin && (
            <>
              <div className='field'>
                <span className='field-name'>Text, if it needs one</span>
                <RichTextEditor key={id} value={value.body} onChange={(body) => change({ body })} label='Text, if it needs one' placeholder='How it works, or what you learned from it' />
                <p className='field-help'>With a text, Google may show its page. Without one it is only for visitors of the site.</p>
              </div>
              <div>
                <MoreLinks
                  title='Links: a demo, the code on GitHub, a video'
                  rows={value.links || []}
                  wrong={wrongLinks}
                  onChange={(links) => {
                    setWrongLinks([]);
                    change({ links });
                  }}
                />
                <p className='field-help mt-2'>The first YouTube link becomes a player on the page.</p>
              </div>
            </>
          )}
        </div>

        <div className='lab-column'>
          <div className='field'>
            <span className='field-name'>Picture</span>
            <Cover upload={upload} cover={saved.picture} name='picture' onRemove={() => setAsked('picture')} />
            {builtin && !saved.picture && <p className='field-help'>Without one, the drawing of it stays: <img src={pictureOf(saved)} alt='' className='lab-drawing' /></p>}
          </div>
          {!builtin && (
            <Address
              folder='coding-lab'
              slug={saved.slug}
              saved={saved.slug}
              title={saved.name}
              live={!hidden}
              wasOut={Boolean(saved.shownAt)}
              onChange={async (slug) => onSaved(await saveThing(id, { slug }))}
            />
          )}
          <label className='field'>
            <span>
              {builtin ? 'Words for shared links' : 'Words for Google and shared links'}{' '}
              <small data-long={(value.description ?? '').length > SHOWN || undefined}>{(value.description ?? '').length} of {SHOWN}</small>
            </span>
            <textarea rows={4} placeholder={auto} {...typed('description')} />
          </label>
          <Preview
            title={labTitle(said)}
            summary={labDescription(said)}
            folder='coding-lab'
            slug={saved.slug}
            card={builtin ? pictureOf(saved) : { kind: 'lab', title: said.name, line: said.line, cover: pictureOf(saved) ?? '' }}
            found={!builtin && Boolean(value.body)}
          />
        </div>
      </div>

      <div className='lab-save'>
        <p role='status'>{unsaved ? 'Unsaved changes' : 'Everything is saved'}</p>
        <button type='button' className='btn is-main' disabled={busy || !unsaved} onClick={save}>{busy ? 'Saving' : 'Save'}</button>
      </div>

      {asked === 'picture' && (
        <Question
          title='Remove the picture?'
          yes='Remove'
          danger
          onClose={() => setAsked('')}
          onYes={async () => {
            onSaved(await removeLabPicture(id));
            setAsked('');
          }}
        >
          <p>The file is deleted. There is no way back.</p>
        </Question>
      )}
      {asked === 'delete' && (
        <DeleteThing
          thing={saved}
          onClose={() => setAsked('')}
          onDone={() => {
            hold('thing', false);
            navigate('/admin/coding-lab', { replace: true });
          }}
        />
      )}
      <Popup setPopup={setPopup} state={popup.state} text={popup.text} type={popup.type} />
    </div>
  );
};

Form.propTypes = { saved: PropTypes.object.isRequired, onSaved: PropTypes.func.isRequired };

/** One thing in the coding lab, with everything about it. */
const EditThing = () => {
  const { setPageTitle } = useOutletContext();
  const { id } = useParams();
  const [thing, setThing] = useState(null);
  const [failed, setFailed] = useState('');

  const load = useCallback(
    () =>
      listThings().then(
        (all) => {
          const found = all.find((one) => String(one.id) === id);
          setThing(found ?? null);
          setFailed(found ? '' : 'This is not in the lab any more.');
        },
        (error) => setFailed(error.message)
      ),
    [id]
  );
  useEffect(() => {
    setPageTitle('Coding Lab');
    load();
  }, [setPageTitle, load]);

  if (failed && !thing) return <LoadFailed message={failed} onRetry={load} />;
  if (!thing || String(thing.id) !== id) return <Loader classes='min-h-60' />;
  return <Form key={id} saved={thing} onSaved={setThing} />;
};

export default EditThing;
