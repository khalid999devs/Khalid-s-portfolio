import { useId } from 'react';
import { IoArrowUp } from 'react-icons/io5';
import Input from '../../../Forms/Input';
import { handleInputValChange } from '../../../../utils/FormValidations/handleValueChange';
import PrimaryButton from '../../../Buttons/PrimaryButton';
import { MdDone } from 'react-icons/md';
import FormIconLists from '../../FormIconLists';
import PropTypes from 'prop-types';
import { withName } from '../../../../utils/typed';

const ProjectTitles = ({
  mode,
  busy,
  values,
  onEdit,
  unsaved,
  setFormMode,
  categories,
  handleCreateProject,
  handleUpdateProjectInfos,
}) => {
  const titlesData = {
    title: values.title,
    subtitle: values.subtitle,
    overview: values.overview,
    role: values.role,
    category: values.category,
    date: values.date,
    locationYear: values.locationYear,
  };
  const categoriesId = useId();

  const handleInputSubmit = (e, name, value) => {
    onEdit((titlesData) => ({
      ...titlesData,
      [name]: withName(titlesData[name], value),
    }));
  };

  const handleRemoveItem = (e, name, value) => {
    onEdit((titlesData) => ({
      ...titlesData,
      [name]: (titlesData[name] || []).filter((item) => item !== value),
    }));
  };

  return (
    <div className='grid gap-8 col-span-10 lg:col-span-7'>
      <div className='box-big-shadow bg-primary-dark rounded-xl min-h-56.25 p-6 pb-11 sm:p-8'>
        <div className='grid gap-8'>
          <h1 className='text-md'>Please enter following information</h1>
          <div className='grid gap-6'>
            <div className='grid gap-8 w-full md:grid-cols-2'>
              <Input
                label={'Project Title'}
                inputProps={{
                  value: titlesData.title,
                  onChange: (e) => handleInputValChange(e, onEdit),
                  name: 'title',
                }}
              />
              <Input
                label={'Project Subtitle'}
                inputProps={{
                  value: titlesData.subtitle,
                  onChange: (e) => handleInputValChange(e, onEdit),
                  name: 'subtitle',
                }}
              />
            </div>

            <Input
              textArea={true}
              label={'Overview'}
              classes={`w-full`}
              inputProps={{
                value: titlesData.overview,
                onChange: (e) => handleInputValChange(e, onEdit),
                name: 'overview',
                rows: 4,
              }}
            />

            <div className='grid gap-3 h-min'>
              <div>
                <h2 className='text-secondary-light text-sm'>Role</h2>
              </div>

              <FormIconLists
                type='horizontal'
                handleInputSubmit={handleInputSubmit}
                handleRemoveItem={handleRemoveItem}
                name={'role'}
                label='New role'
                items={titlesData.role}
              />
            </div>

            <div className='grid gap-8 w-full md:grid-cols-2'>
              <Input
                label={'Location & Year'}
                inputProps={{
                  value: titlesData.locationYear,
                  onChange: (e) => handleInputValChange(e, onEdit),
                  name: 'locationYear',
                }}
              />
              <Input
                label={'Category'}
                inputProps={{
                  value: titlesData.category,
                  name: 'category',
                  autoComplete: 'off',
                  placeholder: 'Website',
                  list: categoriesId,
                  onChange: (e) => handleInputValChange(e, onEdit),
                }}
              />
              <datalist id={categoriesId}>
                {categories.map((category) => (
                  <option key={category} value={category} />
                ))}
              </datalist>
            </div>

            <div className='grid gap-8 w-full md:grid-cols-2'>
              <Input
                label={'Date'}
                inputProps={{
                  value: titlesData.date,
                  onChange: (e) => handleInputValChange(e, onEdit),
                  name: 'date',
                }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className='flex w-full items-end justify-end'>
        <div className='flex items-center gap-3 justify-center'>
          {mode === 'edit' && unsaved && (
            <p className='text-sm text-secondary-light'>Unsaved changes</p>
          )}
          <PrimaryButton
            text={mode === 'create' ? 'Create Project' : 'NEXT PAGE'}
            disabled={mode === 'create' && busy}
            Icon={mode === 'create' ? MdDone : undefined}
            onClick={() =>
              mode === 'create'
                ? handleCreateProject(titlesData)
                : setFormMode('content')
            }
          />
          {mode === 'edit' && (
            <PrimaryButton
                text={'UPDATE'}
              disabled={busy}
              Icon={IoArrowUp}
                onClick={() => handleUpdateProjectInfos(titlesData)}
            />
          )}
        </div>
      </div>
    </div>
  );
};

ProjectTitles.propTypes = {
  mode: PropTypes.string,
  busy: PropTypes.bool,
  values: PropTypes.object.isRequired,
  onEdit: PropTypes.func.isRequired,
  unsaved: PropTypes.bool,
  setFormMode: PropTypes.func,
  categories: PropTypes.arrayOf(PropTypes.string).isRequired,
  handleCreateProject: PropTypes.func,
  handleUpdateProjectInfos: PropTypes.func,
};

export default ProjectTitles;
