import PrimaryButton from '../Buttons/PrimaryButton';
import { loadingGif } from '../../assets';
import PropTypes from 'prop-types';

const Popup = ({
  text,
  classes,
  textClasses,
  type = '',
  state,
  setPopup,
  closeText,
  customButtons,
  loading,
  onClose,
}) => {
  // Close the alert manually
  const closePop = () => {
    setPopup((prev) => ({ ...prev, state: false }));
    if (onClose) onClose();
  };

  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      className={`p-4 px-5 flex flex-col items-center transition-[opacity,scale,visibility] duration-200 ${
        state ? '' : 'invisible scale-0 opacity-0'
      } justify-between gap-4 min-h-50 max-w-[min(25rem,calc(100vw-2rem))] w-full ${
        type === 'success'
          ? 'bg-green-600'
          : type === 'error'
          ? 'bg-red-700'
          : type === 'warning'
          ? 'bg-orange-500'
          : type === 'normal'
          ? 'bg-secondary-main'
          : 'bg-text-main'
      } shadow-lg rounded-xl fixed top-[50%] z-50 left-[50%] ${classes}`}
      style={{ translate: '-50% -50%' }}
    >
      <p
        className={`w-full max-h-[60vh] overflow-y-auto wrap-anywhere text-lg p-2 text-left ${
          type === 'warning'
            ? 'text-text-main'
            : type === 'normal'
            ? 'text-tertiary-main'
            : 'text-primary-main'
        } ${textClasses}`}
      >
        {text || 'Pop up text'}
      </p>

      {loading ? (
        <div className='w-full grow flex items-start justify-center'>
          <img
            src={loadingGif}
            className='w-25 h-25'
            alt='loading img'
          />
        </div>
      ) : (
        <div className='flex items-center justify-center gap-3 mb-3 w-full'>
          <PrimaryButton
            onClick={closePop}
            text={closeText || 'Ok'}
            classes={
              'bg-onPrimary-main text-body-main py-2! border-secondary-main!'
            }
            textClasses={'text-xs!'}
          />
          {customButtons}
        </div>
      )}
    </div>
  );
};

Popup.propTypes = {
  text: PropTypes.string,
  icon: PropTypes.elementType,
  classes: PropTypes.string,
  textClasses: PropTypes.string,
  type: PropTypes.string,
  state: PropTypes.bool,
  setPopup: PropTypes.func,
  closeText: PropTypes.string,
  customButtons: PropTypes.array,
  loading: PropTypes.bool,
  onClose: PropTypes.func,
};

export default Popup;
