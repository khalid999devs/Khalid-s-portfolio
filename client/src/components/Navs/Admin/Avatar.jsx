import { avatarImg } from '../../../assets';

const Avatar = () => {
  return (
    <div className='w-8.25 h-7.75'>
      <img src={avatarImg} className='h-full w-full rounded-full object-cover' alt='' />
    </div>
  );
};

export default Avatar;
