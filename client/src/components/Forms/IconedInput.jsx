import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { IoAddCircleOutline } from 'react-icons/io5';
import PropTypes from 'prop-types';

const IconedInput = ({
  name,
  label,
  handleSubmit,
  inputProps,
  size = 'small',
  inputClasses,
  classes,
}) => {
  const [value, setValue] = useState('');
  const form = useRef(null);

  // A name left in the box counts too, or a save would lose it. It is taken when
  // the press ends: taken at its start, the button under the pointer moves away.
  useEffect(() => {
    if (!value.trim()) return undefined;
    const leave = (event) => {
      if (form.current.contains(event.target)) return;
      flushSync(() => {
        handleSubmit(event, name, value.trim());
        setValue('');
      });
    };
    window.addEventListener('pointerup', leave, true);
    return () => window.removeEventListener('pointerup', leave, true);
  }, [value, name, handleSubmit]);

  const take = (e) => {
    if (value.trim()) handleSubmit(e, name, value.trim());
    setValue('');
  };

  return (
    <form
      ref={form}
      className={`grid grid-cols-[1fr_auto] gap-5 px-2.5 ${
        size === 'small'
          ? 'py-2 border rounded-md'
          : size === 'normal'
          ? 'py-2.5 border rounded-lg placeholder:font-extralight'
          : 'py-3 border rounded-lg placeholder:font-extralight'
      } border-secondary-main/50 ${classes}`}
      onSubmit={(e) => {
        e.preventDefault();
        take(e);
      }}
      onKeyDown={(e) => e.key === 'Tab' && take(e)}
    >
      <input
        type={'text'}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        name={name}
        aria-label={label}
        {...inputProps}
        className={
          `outline-none w-full placeholder:text-secondary-main placeholder:opacity-100 bg-transparent text-primary-main text-base ${
            size === 'small' && 'text-sm!'
          }  ` + inputClasses
        }
        placeholder='Name'
      />
      <button
        type='submit'
        aria-label='Add'
        className='text-secondary-light text-2xl flex items-center justify-center'
      >
        <IoAddCircleOutline />
      </button>
    </form>
  );
};


IconedInput.propTypes = {
  name: PropTypes.string,
  label: PropTypes.string,
  handleSubmit: PropTypes.func,
  inputProps: PropTypes.object,
  size: PropTypes.string,
  inputClasses: PropTypes.string,
  classes: PropTypes.string,
};

export default IconedInput;
