import { Link, useLocation } from 'react-router-dom';
import { useLenis } from 'lenis/react';
import PropTypes from 'prop-types';
import Logo from '../../Logo/Logo';

/** The mark, the way home. Also in the admin bar. */
const NavLogo = ({ onClick }) => {
  const { pathname } = useLocation();
  const lenis = useLenis();

  return (
    <Link
      to='/'
      aria-label='Khalid Ahammed, home'
      className='-m-2 flex w-fit items-center p-2 select-none pointer-all'
      onClick={() => {
        // In the menu nobody sees the way, and the page behind it is held.
        if (pathname === '/') lenis?.scrollTo(0, { force: true, immediate: Boolean(onClick) });
        onClick?.();
      }}
    >
      <Logo />
    </Link>
  );
};

NavLogo.propTypes = { onClick: PropTypes.func };

export default NavLogo;
