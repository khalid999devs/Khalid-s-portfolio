import IconedInput from '../Forms/IconedInput';
import IconedText from '../utils/IconedText';
import PropTypes from 'prop-types';

const FormIconLists = ({
  handleInputSubmit,
  handleRemoveItem,
  name,
  label,
  items = [],
  type = 'vertical',
}) => {
  return (
    <div
      className={
        `grid w-full ${type === 'horizontal' ? 'gap-4 md:grid-cols-[max(180px)_1fr]' : 'gap-[1.1rem]'}`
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
  type: PropTypes.oneOf(['vertical', 'horizontal']),
};

export default FormIconLists;
