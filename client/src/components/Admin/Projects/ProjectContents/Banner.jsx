import { useState } from 'react';
import PropTypes from 'prop-types';
import { useDropzone } from 'react-dropzone';
import { MdOutlineAddPhotoAlternate, MdOutlineDelete } from 'react-icons/md';
import { reqFileWrapper } from '../../../../axios/requests';
import Question from '../../Blog/Question';

const Banner = ({ url, onAdd, onRefused, onRemove }) => {
  const [removing, setRemoving] = useState(false);
  const { getRootProps, getInputProps, open, isDragActive } = useDropzone({
    onDropAccepted: (files) => onAdd('bannerImg', files),
    onDropRejected: onRefused,
    accept: { 'image/*': ['.png', '.jpg', '.jpeg', '.webp'] },
    multiple: false,
    noClick: true,
    noKeyboard: true,
  });

  return (
    <section
      {...getRootProps()}
      className={`col-span-10 grid content-start gap-4 rounded-xl bg-primary-dark p-6 box-big-shadow sm:p-8 lg:col-span-4 ${
        isDragActive ? 'outline-2 outline-dashed outline-onPrimary-main' : ''
      }`}
    >
      <input {...getInputProps()} />
      <h3 className='text-sm font-medium'>Project banner</h3>
      {url ? (
        <img src={reqFileWrapper(url)} alt='The banner now' className='max-h-80 w-full rounded-lg bg-black/40 object-contain' />
      ) : (
        <p className='grid min-h-40 place-items-center rounded-lg border border-dashed border-secondary-main p-4 text-center text-sm text-secondary-light'>
          No banner yet. Drop a picture here or use the button.
        </p>
      )}
      <div className='flex flex-wrap gap-2'>
        <button type='button' className='btn' onClick={open}>
          <MdOutlineAddPhotoAlternate aria-hidden='true' /> {url ? 'Change' : 'Add picture'}
        </button>
        {url && (
          <button type='button' className='btn is-danger' onClick={() => setRemoving(true)}>
            <MdOutlineDelete aria-hidden='true' /> Remove
          </button>
        )}
      </div>
      {removing && (
        <Question
          title='Remove the banner?'
          yes='Remove'
          danger
          onClose={() => setRemoving(false)}
          onYes={async () => {
            await onRemove('bannerImg');
            setRemoving(false);
          }}
        >
          <p>The file is deleted. There is no way back.</p>
        </Question>
      )}
    </section>
  );
};

Banner.propTypes = {
  url: PropTypes.string,
  onAdd: PropTypes.func.isRequired,
  onRefused: PropTypes.func.isRequired,
  onRemove: PropTypes.func.isRequired,
};

export default Banner;
