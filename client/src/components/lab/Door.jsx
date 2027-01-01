import { useEffect } from 'react';
import PropTypes from 'prop-types';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import MetaCard from '../utils/MetaCard';
import { labDescription, labPath, labTitle } from '../../Constants/lab';

/**
 * The address to share a part of the home page with. A visitor goes on at once
 * and keeps what the link carries after the #. Without JavaScript this says what
 * it is.
 */
const Door = ({ thing }) => {
  const { hash } = useLocation();
  const navigate = useNavigate();
  const to = `/${hash || (thing.unlisted ? '' : `#${thing.builtin}`)}`;
  const description = labDescription(thing);

  useEffect(() => {
    navigate(to, { replace: true });
  }, [to, navigate]);

  return (
    <div className='story-frame'>
      <MetaCard title={labTitle(thing)} path={labPath(thing)} description={description} />
      <h1 className='type-title wrap-anywhere'>{thing.name}</h1>
      <p className='type-lead mt-8 text-onPrimary-main'>{description}</p>
      <Link to={to} className='type-lead mt-8 inline-block story-link pointer-all'>Open it</Link>
    </div>
  );
};

Door.propTypes = { thing: PropTypes.object.isRequired };

export default Door;
