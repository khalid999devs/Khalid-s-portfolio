import { useState } from 'react';
import PropTypes from 'prop-types';
import { useDropzone } from 'react-dropzone';
import { MdArrowBack, MdArrowForward, MdOutlineAddPhotoAlternate, MdOutlineDelete, MdOutlineVideoCall } from 'react-icons/md';
import { reqFileWrapper } from '../../../../axios/requests';
import { useHold } from '../../../../hooks/useLeaveGuard';
import { movedTo } from '../../../../utils/lists';
import Question from '../../Blog/Question';

/** The pictures or the videos of a project: add, put in order, remove. */
const MediaList = ({ list, title, hint, items, video = false, hold, onAdd, onRefused, onOrder, onRemove, classes }) => {
  // Files the server did not take, for another try.
  const [left, setLeft] = useState([]);
  const [removing, setRemoving] = useState(null);
  useHold(hold, list, left.length > 0);

  const one = video ? 'video' : 'picture';
  const add = async (files) => {
    if (!files.length) return;
    setLeft(await onAdd(list, files));
  };
  const move = (from, to) => onOrder(list, movedTo(items.map(({ id }) => id), from, to));
  const { getRootProps, getInputProps, open, isDragActive } = useDropzone({
    onDropAccepted: add,
    onDropRejected: onRefused,
    accept: video ? { 'video/*': ['.mp4', '.mov', '.mkv', '.webm'] } : { 'image/*': ['.png', '.jpg', '.jpeg', '.webp'] },
    noClick: true,
    noKeyboard: true,
  });
  const Icon = video ? MdOutlineVideoCall : MdOutlineAddPhotoAlternate;

  return (
    <section
      {...getRootProps()}
      className={`grid content-start gap-5 rounded-xl bg-primary-dark p-6 box-big-shadow sm:p-8 ${
        isDragActive ? 'outline-2 outline-dashed outline-onPrimary-main' : ''
      } ${classes}`}
    >
      <input {...getInputProps()} />
      <div className='flex flex-wrap items-start justify-between gap-4'>
        <div className='grid gap-1'>
          <h3 className='text-sm font-medium'>{title}</h3>
          <p className='text-xs text-secondary-light'>{hint}</p>
        </div>
        <button type='button' className='btn' onClick={open}>
          <Icon aria-hidden='true' /> Add {one}s
        </button>
      </div>

      {left.length > 0 && (
        <div role='alert' className='flex flex-wrap items-center gap-3 text-sm text-orange-300'>
          {left.length === 1 ? `This ${one} was not uploaded.` : `These ${left.length} ${one}s were not uploaded.`}
          <button type='button' className='btn is-small' onClick={() => add(left)}>Try again</button>
          <button type='button' className='btn is-small' onClick={() => setLeft([])}>Leave it</button>
        </div>
      )}

      {items.length > 0 ? (
        <ol className='grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3'>
          {items.map(({ id, url }, i) => (
            <li key={id} className='overflow-hidden rounded-lg border border-secondary-main/40'>
              {video ? (
                <video src={reqFileWrapper(url)} controls playsInline preload='metadata' className='aspect-4/3 w-full bg-black object-contain' />
              ) : (
                <img src={reqFileWrapper(url)} alt={`${title}, ${i + 1}`} loading='lazy' className='aspect-4/3 w-full bg-black/40 object-contain' />
              )}
              <div className='flex justify-between'>
                <button type='button' className='tool' aria-label={`Move ${one} ${i + 1} earlier`} disabled={i === 0} onClick={() => move(i, i - 1)}>
                  <MdArrowBack />
                </button>
                <select
                  className='w-9 cursor-pointer appearance-none bg-transparent text-center text-xs text-secondary-light hover:text-primary-main'
                  aria-label={`Place of ${one} ${i + 1}`}
                  title='Choose a place'
                  value={i}
                  onChange={(event) => move(i, Number(event.target.value))}
                >
                  {items.map((item, place) => (
                    <option key={item.id} value={place}>{place + 1}</option>
                  ))}
                </select>
                <button type='button' className='tool' aria-label={`Move ${one} ${i + 1} later`} disabled={i === items.length - 1} onClick={() => move(i, i + 1)}>
                  <MdArrowForward />
                </button>
                <button type='button' className='tool hover:text-red-400!' aria-label={`Remove ${one} ${i + 1}`} onClick={() => setRemoving(id)}>
                  <MdOutlineDelete />
                </button>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className='text-sm text-secondary-light'>None yet. Drop files here or use the button.</p>
      )}

      {removing && (
        <Question
          title={`Remove this ${one}?`}
          yes='Remove'
          danger
          onClose={() => setRemoving(null)}
          onYes={async () => {
            await onRemove(list, removing);
            setRemoving(null);
          }}
        >
          <p>The file is deleted. There is no way back.</p>
        </Question>
      )}
    </section>
  );
};

MediaList.propTypes = {
  list: PropTypes.oneOf(['videos', 'thumbnailContents', 'sliderContents']).isRequired,
  title: PropTypes.string.isRequired,
  hint: PropTypes.string.isRequired,
  items: PropTypes.array.isRequired,
  video: PropTypes.bool,
  hold: PropTypes.func.isRequired,
  onAdd: PropTypes.func.isRequired,
  onRefused: PropTypes.func.isRequired,
  onOrder: PropTypes.func.isRequired,
  onRemove: PropTypes.func.isRequired,
  classes: PropTypes.string,
};

export default MediaList;
