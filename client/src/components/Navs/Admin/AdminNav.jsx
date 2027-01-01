import { adminNavLinks } from '../../../Constants/admin';
import { useEffect, useRef } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { MdLogout } from 'react-icons/md';

const AdminNav = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const strip = useRef(null);

  // On a phone the menu is a strip to swipe. The open page stays in sight.
  useEffect(() => {
    const link = strip.current.querySelector('[aria-current="page"]');
    if (link) strip.current.scrollLeft = link.offsetLeft - (strip.current.clientWidth - link.offsetWidth) / 2;
  }, [pathname]);

  return (
    <div ref={strip} className='relative flex overflow-x-auto [scrollbar-width:none] lg:fixed lg:flex-col lg:min-h-screen justify-between gap-1 lg:gap-12 lg:max-w-46.25 w-full lg:pb-28'>
      <div className='flex gap-1 lg:grid lg:gap-3'>
        {adminNavLinks.map((item, key) => (
          <NavLink
            key={key}
            to={item.path}
            end={item.path === ''}
            className={({ isActive }) =>
              `py-2.5 px-4 flex items-center gap-3 group duration-300 transition-all text-lg text-secondary-light w-full whitespace-nowrap hover:bg-primary-dark hover:text-onPrimary-main rounded-lg ${
                isActive || (item.path === 'projects' && pathname.startsWith('/admin/edit-project'))
                  ? 'bg-primary-dark text-onPrimary-main!'
                  : ''
              }`
            }
          >
            <item.icon className='text-lg group-hover:transition-all group-hover:duration-300 group-hover:text-onPrimary-main' />
            <p>{item.title}</p>
          </NavLink>
        ))}
      </div>
      <div>
        <button
          className='py-2.5 px-4 flex items-center gap-3 group duration-300 transition-all text-lg text-secondary-light w-full whitespace-nowrap group hover:bg-primary-dark hover:text-onPrimary-main rounded-lg'
          type='button'
          // The login page signs out. Until then the page can still ask about unsaved work.
          onClick={() => navigate('/admin-login', { state: { signOut: true } })}
        >
          <MdLogout className='text-lg group-hover:transition-all group-hover:duration-300 group-hover:text-onPrimary-main' />
          <p>Log out</p>
        </button>
      </div>
    </div>
  );
};

export default AdminNav;
