import { IoSearch } from 'react-icons/io5';
import PropTypes from 'prop-types';

const Searchinput = ({ value, onChange }) => {
  return (
    <div className='w-full'>
      <form
        onSubmit={(e) => e.preventDefault()}
        className='w-full flex gap-1 pl-2 pr-4 text-secondary-light'
      >
        <div className='flex items-center justify-center'>
          <IoSearch className='text-xl text-secondary-light' />
        </div>
        <input
          type='search'
          name='search'
          aria-label='Search'
          maxLength={200}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className='text-lg min-w-25 px-2 placeholder:text-secondary-light bg-transparent text-primary-main outline-none'
          placeholder='Search here...'
        />
      </form>
    </div>
  );
};

Searchinput.propTypes = {
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
};

export default Searchinput;
