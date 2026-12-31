import IconedInput from '../Forms/IconedInput';
import IconedText from '../utils/IconedText';
import PropTypes from 'prop-types';

const FormIconLists = ({
  handleInputSubmit,
  handleRemoveItem,
  name,
  label,
  items = [],
  containerClasses,
  type = 'verticle',
}) => {
  return (
    <div
      className={
        `grid gap-[1.1rem] w-full ${
          type === 'horizontal' && 'md:grid-cols-[max(180px)_1fr] gap-4'
        } ` + containerClasses
      }
    >
      <div className='max-w-45 w-full'>
        <IconedInput name={name} label={label} handleSubmit={handleInputSubmit} />
      </div>
      <div className='flex items-center gap-x-1.5 gap-y-2.5 flex-wrap'>
        {items?.map((item, key) => (
          <IconedText
            key={key}
            onIconClick={(e) => handleRemoveItem(e, name, item)}
            text={item}
          />
        ))}
      </div>
    </div>
  );
};


FormIconLists.propTypes = {
  handleInputSubmit: PropTypes.func,
  handleRemoveItem: PropTypes.func,
  name: PropTypes.string,
  label: PropTypes.string,
  items: PropTypes.array,
  containerClasses: PropTypes.string,
  type: PropTypes.string,
};

export default FormIconLists;
