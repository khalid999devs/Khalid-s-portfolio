import { useState } from 'react';
import PrimaryButton from '../../../Buttons/PrimaryButton';
import { MdDone } from 'react-icons/md';
import Input from '../../../Forms/Input';
import { handleInputValChange } from '../../../../utils/FormValidations/handleValueChange';
import FormIconLists from '../../FormIconLists';
import PropTypes from 'prop-types';
import MoreLinks from './MoreLinks';
import { linkHint, typedLink, typedLinks, withName } from '../../../../utils/typed';

const LINKS = ['siteLink', 'designLink', 'codeLink'];

const LinksAndTechs = ({ saved, values, onEdit, busy, unsaved, handleSubmitData }) => {
  const [refused, setRefused] = useState(false);
  const [wrongRows, setWrongRows] = useState([]);
  const data = {
    siteLink: values.siteLink,
    designLink: values.designLink,
    codeLink: values.codeLink,
    techStack: values.techStack,
  };
  const rows = values.links || [];

  const handleInputSubmit = (e, name, value) => {
    onEdit((data) => ({ ...data, [name]: withName(data[name], value) }));
  };
  const handleRemoveItem = (e, name, text) => {
    onEdit((data) => ({
      ...data,
      [name]: [...data[name].filter((item) => item !== text)],
    }));
  };

  // A link nobody touched is sent back as it is.
  const submit = () => {
    const links = Object.fromEntries(
      LINKS.map((name) => [name, data[name] === saved[name] ? data[name] : typedLink(data[name])])
    );
    const wrong = LINKS.some((name) => links[name] === null && data[name]);
    const more = typedLinks(rows);
    setRefused(wrong);
    setWrongRows(more.wrong);
    if (wrong || more.wrong.length) return;
    const ready = { ...links, links: more.links };
    onEdit((data) => ({ ...data, ...ready }));
    handleSubmitData({ ...data, ...ready });
  };
  const hint = (name) => {
    const msg = linkHint(data[name]);
    return msg ? { msg, state: refused && typedLink(data[name]) === null ? 'error' : 'warning' } : undefined;
  };

  return (
    <div className='box-big-shadow bg-primary-dark rounded-xl min-h-56.25 p-6 sm:p-8 col-span-10 lg:col-span-6'>
      <div className='grid gap-8'>
        <div className='grid gap-8 w-full md:grid-cols-2'>
          <Input
            label={'Live Sitelink'}
            alert={hint('siteLink')}
            inputProps={{
              value: data.siteLink || '',
              onChange: (e) => handleInputValChange(e, onEdit),
              name: 'siteLink',
            }}
          />
          <Input
            label={'GitHub Code Link'}
            alert={hint('codeLink')}
            inputProps={{
              value: data.codeLink || '',
              onChange: (e) => handleInputValChange(e, onEdit),
              name: 'codeLink',
            }}
          />
        </div>
        <div className='grid gap-8 w-full md:grid-cols-1'>
          <Input
            label={'Design Link'}
            alert={hint('designLink')}
            inputProps={{
              value: data.designLink || '',
              onChange: (e) => handleInputValChange(e, onEdit),
              name: 'designLink',
            }}
          />
        </div>
        <MoreLinks
          rows={rows}
          wrong={wrongRows}
          onChange={(links) => {
            setWrongRows([]);
            onEdit((data) => ({ ...data, links }));
          }}
        />
        <div className='grid sm:grid-cols-[max(70px)_1fr] gap-4 h-min'>
          <div>
            <h2 className='text-secondary-light text-sm mt-2'>Tech Stack</h2>
          </div>

          <FormIconLists
            handleInputSubmit={handleInputSubmit}
            handleRemoveItem={handleRemoveItem}
            name={'techStack'}
            label='New technology'
            items={data.techStack}
          />
        </div>
      </div>

      <div className='flex w-full items-center justify-end gap-3 mt-8'>
        {unsaved && <p className='text-sm text-secondary-light'>Unsaved changes</p>}
        <PrimaryButton
          state='small'
          text='SAVE'
          disabled={busy}
          Icon={MdDone}
          classes={`rounded-full!`}
          onClick={submit}
        />
      </div>
    </div>
  );
};


LinksAndTechs.propTypes = {
  busy: PropTypes.bool,
  unsaved: PropTypes.bool,
  saved: PropTypes.object.isRequired,
  values: PropTypes.object.isRequired,
  onEdit: PropTypes.func.isRequired,
  handleSubmitData: PropTypes.func,
};

export default LinksAndTechs;
