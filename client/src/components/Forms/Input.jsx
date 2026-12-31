import { useId } from 'react';
import { IoEye } from 'react-icons/io5';
import { IoEyeOff } from 'react-icons/io5';
import PropTypes from 'prop-types';

const Input = ({
  inputProps,
  label,
  alert,
  type,
  show,
  onShowClick,
  classes,
  inputClasses,
  textArea = false,
  size = 'normal',
  labelClass,
}) => {
  const id = useId();
  const said = alert?.msg ? { 'aria-describedby': `${id}-said`, 'aria-invalid': alert.state === 'error' } : {};

  return (
    <div className={`grid gap-2 w-full min-w-0 ${classes || ''}`}>
      <label
        htmlFor={id}
        className={
          `${
            size === 'small'
              ? 'text-sm'
              : size === 'normal'
              ? 'text-sm'
              : 'text-md'
          } text-secondary-light font-medium opacity-90 ${labelClass || ''}`
        }
      >
        {label}
      </label>
      <div className='relative'>
        {!textArea ? (
          <input
            id={id}
            type={type || 'text'}
            {...said}
            {...inputProps}
            className={
              `p-3.5 ${
                size === 'small'
                  ? 'py-2 border-b rounded-md'
                  : size === 'normal'
                  ? 'py-2.5 border rounded-lg placeholder:font-extralight'
                  : 'py-3 border rounded-lg placeholder:font-extralight'
              } text-md border-secondary-main/50 outline-none focus:border-onPrimary-main w-full placeholder:text-secondary-main placeholder:opacity-100 bg-transparent text-primary-main ${show === undefined ? '' : 'pr-12'} ${inputClasses || ''}`
            }
          />
        ) : (
          <textarea
            id={id}
            {...said}
            {...inputProps}
            className={
              `p-3.5 py-2.5 text-sm border border-secondary-main/50 outline-none focus:border-onPrimary-main rounded-lg w-full bg-transparent placeholder:text-secondary-main placeholder:opacity-80 placeholder:font-extralight text-text-main ${inputClasses || ''}`
            }
          ></textarea>
        )}
        {(show === true || show === false) && (
          <button
            type='button'
            aria-label={show ? 'Hide the password' : 'Show the password'}
            className='absolute right-1 top-1/2 grid size-10 -translate-y-1/2 cursor-pointer place-items-center rounded-lg'
            onClick={onShowClick}
          >
            {show ? <IoEye /> : <IoEyeOff />}
          </button>
        )}
      </div>

      {alert?.msg && (
        <p
          id={`${id}-said`}
          role={alert.state === 'error' ? 'alert' : undefined}
          className={`${
            alert.state === 'error'
              ? 'text-red-400'
              : alert.state === 'none'
              ? 'text-tertiary-main'
              : 'text-orange-300'
          } text-xs ml-1 -mt-1.5 wrap-anywhere`}
        >
          {alert.msg}
        </p>
      )}
    </div>
  );
};


Input.propTypes = {
  inputProps: PropTypes.object,
  label: PropTypes.string,
  alert: PropTypes.shape({
    msg: PropTypes.string,
    state: PropTypes.string,
  }),
  type: PropTypes.string,
  show: PropTypes.bool,
  onShowClick: PropTypes.func,
  classes: PropTypes.string,
  inputClasses: PropTypes.string,
  textArea: PropTypes.bool,
  size: PropTypes.string,
  labelClass: PropTypes.string,
};

export default Input;
