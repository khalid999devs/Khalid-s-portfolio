import { useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { MdDone, MdOutlineDelete } from 'react-icons/md';
import FormIconLists from '../FormIconLists';
import IconedInput from '../../Forms/IconedInput';
import PrimaryButton from '../../Buttons/PrimaryButton';
import useEdits from '../../../hooks/useEdits';
import { useHold } from '../../../hooks/useLeaveGuard';
import { withName } from '../../../utils/typed';

const NONE = { Languages: [], Frontend: [], Backend: [] };

const Technologies = ({ technologies, hold, onSave }) => {
  const saved = useMemo(() => ({ groups: technologies || NONE }), [technologies]);
  const { value, unsaved, edit, settle } = useEdits(saved);
  const [busy, setBusy] = useState(false);
  useHold(hold, 'technologies', unsaved);

  const { groups } = value;
  const change = (next) => edit((now) => ({ ...now, groups: next(now.groups) }));
  const put = (group, next) => change((now) => ({ ...now, [group]: next(now[group]) }));

  const save = async () => {
    setBusy(true);
    if (await onSave(groups)) settle({ groups });
    setBusy(false);
  };

  return (
    <div className='col-span-9 box-big-shadow bg-primary-dark rounded-xl min-h-56.25 p-6 sm:p-8'>
      <div className='grid gap-8'>
        <h1 className='text-md'>The technologies on the About page</h1>
        <div className='grid gap-10'>
          {Object.entries(groups).map(([group, names]) => (
            <div key={group} className='grid h-min gap-4 sm:grid-cols-[7rem_1fr]'>
              <div className='flex items-start gap-1'>
                <h2 className='mt-2 min-w-0 text-sm wrap-anywhere text-secondary-light'>{group}</h2>
                {names.length === 0 && (
                  <button
                    type='button'
                    className='tool'
                    aria-label={`Remove the group ${group}`}
                    onClick={() => change((now) => Object.fromEntries(Object.entries(now).filter(([name]) => name !== group)))}
                  >
                    <MdOutlineDelete />
                  </button>
                )}
              </div>
              <FormIconLists
                handleInputSubmit={(e, name, typed) => put(group, (list) => withName(list, typed))}
                handleRemoveItem={(e, name, text) => put(group, (list) => list.filter((item) => item !== text))}
                name={group}
                label={`New name in ${group}`}
                items={names}
              />
            </div>
          ))}
          <div className='grid h-min gap-4 sm:grid-cols-[7rem_1fr]'>
            <h2 className='mt-2 text-sm text-secondary-light'>New group</h2>
            <div className='max-w-45'>
              <IconedInput
                name='group'
                label='Name of the new group'
                handleSubmit={(e, name, typed) => change((now) => ({ ...now, [typed]: now[typed] ?? [] }))}
              />
            </div>
          </div>
        </div>
      </div>

      <div className='flex w-full items-center justify-end gap-3 mt-8'>
        {unsaved && <p className='text-sm text-secondary-light'>Unsaved changes</p>}
        <PrimaryButton state='small' text='SAVE' disabled={busy} Icon={MdDone} classes={`rounded-full!`} onClick={save} />
      </div>
    </div>
  );
};

Technologies.propTypes = {
  technologies: PropTypes.object,
  hold: PropTypes.func.isRequired,
  onSave: PropTypes.func.isRequired,
};

export default Technologies;
